"""PyTorch Artificial Neural Network (ANN) Landslide Prediction Engine.

Implements:
- Leakage-free spatial cluster splitting (Group split by cluster_id)
- Train-only median imputation and Z-score standardization
- Class-imbalance weighted BCEWithLogitsLoss training
- Multi-layer perceptron with LayerNorm, GELU, and Dropout
- Monte Carlo Dropout for epistemic uncertainty & prediction confidence
- PyTorch Autograd input-gradient sensitivity + Test-set permutation importance
- Exact evaluation metrics: Confusion Matrix, Precision, Recall, F1, ROC-AUC, PR-AUC, Brier Score
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

from config import ARTIFACTS_DIR, FEATURE_COLUMNS, FEATURE_METADATA


class LandslideMLP(nn.Module):
    """Multi-Layer Perceptron for nonlinear landslide susceptibility classification."""

    def __init__(self, input_dim: int = 8, dropout_rate: float = 0.15) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(input_dim, 64),
            nn.LayerNorm(64),
            nn.GELU(),
            nn.Dropout(dropout_rate),
            nn.Linear(64, 32),
            nn.LayerNorm(32),
            nn.GELU(),
            nn.Dropout(dropout_rate),
            nn.Linear(32, 16),
            nn.GELU(),
            nn.Linear(16, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x).squeeze(-1)


def compute_binary_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5) -> Dict[str, Any]:
    """Compute classification, ROC-AUC, PR-AUC, calibration, and confusion matrix without external sklearn."""
    y_true = y_true.astype(int)
    y_pred = (y_prob >= threshold).astype(int)

    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    tn = int(np.sum((y_true == 0) & (y_pred == 0)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))

    total = max(len(y_true), 1)
    accuracy = (tp + tn) / total
    precision = tp / max(tp + fp, 1)
    recall = tp / max(tp + fn, 1)
    f1 = (2 * precision * recall) / max(precision + recall, 1e-12)
    specificity = tn / max(tn + fp, 1)
    brier = float(np.mean((y_prob - y_true) ** 2))

    # ROC curve and AUC (trapezoidal integration over sorted scores)
    order = np.argsort(-y_prob)
    y_sorted = y_true[order]
    n_pos = max(int(np.sum(y_true == 1)), 1)
    n_neg = max(int(np.sum(y_true == 0)), 1)

    tps = np.cumsum(y_sorted)
    fps = np.cumsum(1 - y_sorted)
    tpr = np.concatenate([[0.0], tps / n_pos, [1.0]])
    fpr = np.concatenate([[0.0], fps / n_neg, [1.0]])
    roc_auc = float(np.trapz(tpr, fpr))

    # PR-AUC (stepwise precision-recall)
    precisions = tps / np.maximum(tps + fps, 1)
    recalls = tps / n_pos
    pr_auc = float(np.sum(np.diff(np.concatenate([[0.0], recalls])) * precisions))

    # Downsample ROC curve & PR curve to ~25 points for clean frontend rendering
    idx = np.linspace(0, len(fpr) - 1, min(25, len(fpr)), dtype=int)
    roc_curve = [{"fpr": round(float(fpr[i]), 4), "tpr": round(float(tpr[i]), 4)} for i in idx]

    pr_idx = np.linspace(0, len(recalls) - 1, min(25, len(recalls)), dtype=int)
    pr_curve = [{"recall": round(float(recalls[i]), 4), "precision": round(float(precisions[i]), 4)} for i in pr_idx]

    # Calibration bins (5 bins) & Expected Calibration Error (ECE)
    calibration_bins = []
    ece = 0.0
    for lo, hi in [(0.0, 0.2), (0.2, 0.4), (0.4, 0.6), (0.6, 0.8), (0.8, 1.01)]:
        mask = (y_prob >= lo) & (y_prob < hi)
        if np.any(mask):
            mean_pred = float(np.mean(y_prob[mask]))
            obs_freq = float(np.mean(y_true[mask]))
            cnt = int(np.sum(mask))
            ece += (cnt / total) * abs(obs_freq - mean_pred)
            calibration_bins.append({
                "bin": f"{int(lo*100)}-{min(int(hi*100), 100)}%",
                "mean_predicted": round(mean_pred, 4),
                "observed_frequency": round(obs_freq, 4),
                "count": cnt,
            })

    return {
        "threshold": threshold,
        "accuracy": round(float(accuracy), 4),
        "precision": round(float(precision), 4),
        "recall": round(float(recall), 4),
        "f1_score": round(float(f1), 4),
        "specificity": round(float(specificity), 4),
        "roc_auc": round(float(roc_auc), 4),
        "pr_auc": round(float(pr_auc), 4),
        "brier_score": round(float(brier), 4),
        "ece": round(float(ece), 4),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
        "roc_curve": roc_curve,
        "pr_curve": pr_curve,
        "calibration_bins": calibration_bins,
        "support": {"negative": int(np.sum(y_true == 0)), "positive": int(np.sum(y_true == 1))},
    }


class ANNEngine:
    """Wrapper managing preprocessing, training, evaluation, inference, uncertainty, and XAI sensitivity."""

    def __init__(self, artifacts_dir: Path | None = None) -> None:
        self.artifacts_dir = artifacts_dir or ARTIFACTS_DIR
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)
        self.model: Optional[LandslideMLP] = None
        self.medians: np.ndarray = np.zeros(len(FEATURE_COLUMNS), dtype=np.float32)
        self.mean: np.ndarray = np.zeros(len(FEATURE_COLUMNS), dtype=np.float32)
        self.std: np.ndarray = np.ones(len(FEATURE_COLUMNS), dtype=np.float32)
        self.feature_min: np.ndarray = np.zeros(len(FEATURE_COLUMNS), dtype=np.float32)
        self.feature_max: np.ndarray = np.ones(len(FEATURE_COLUMNS), dtype=np.float32)
        self.report: Dict[str, Any] = {}
        self.test_predictions_cache: Optional[Tuple[np.ndarray, np.ndarray, pd.DataFrame]] = None

    @property
    def model_path(self) -> Path:
        return self.artifacts_dir / "ann_model.pt"

    @property
    def report_path(self) -> Path:
        return self.artifacts_dir / "ann_report.json"

    def _split_by_cluster(
        self, df: pd.DataFrame, seed: int = 42
    ) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
        """Group-aware split by cluster_id (65% train, 15% val, 20% test) to prevent spatial leakage."""
        rng = np.random.default_rng(seed)
        clusters = np.array(sorted(df["cluster_id"].unique()))
        rng.shuffle(clusters)
        n = len(clusters)
        n_train = max(1, int(round(0.65 * n)))
        n_val = max(1, int(round(0.15 * n)))

        train_clusters = set(clusters[:n_train])
        val_clusters = set(clusters[n_train : n_train + n_val])
        test_clusters = set(clusters[n_train + n_val :])
        if not test_clusters:
            test_clusters = {clusters[-1]}
            val_clusters = val_clusters - test_clusters

        train_df = df[df["cluster_id"].isin(train_clusters)].reset_index(drop=True)
        val_df = df[df["cluster_id"].isin(val_clusters)].reset_index(drop=True)
        test_df = df[df["cluster_id"].isin(test_clusters)].reset_index(drop=True)
        return train_df, val_df, test_df

    def _fit_preprocessor(self, X_raw: np.ndarray) -> None:
        self.medians = np.nanmedian(X_raw, axis=0).astype(np.float32)
        X_imp = np.where(np.isnan(X_raw), self.medians, X_raw)
        self.mean = np.mean(X_imp, axis=0).astype(np.float32)
        self.std = np.maximum(np.std(X_imp, axis=0), 1e-6).astype(np.float32)
        self.feature_min = np.min(X_imp, axis=0).astype(np.float32)
        self.feature_max = np.max(X_imp, axis=0).astype(np.float32)

    def _transform(self, X_raw: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        missing_mask = np.isnan(X_raw)
        X_imp = np.where(missing_mask, self.medians, X_raw).astype(np.float32)
        X_norm = (X_imp - self.mean) / self.std
        return X_norm, missing_mask

    def train(self, df: pd.DataFrame, epochs: int = 55, seed: int = 42) -> Dict[str, Any]:
        torch.manual_seed(seed)
        np.random.seed(seed)

        train_df, val_df, test_df = self._split_by_cluster(df, seed=seed)

        X_train_raw = train_df[FEATURE_COLUMNS].to_numpy(dtype=np.float32)
        y_train = train_df["landslide_event"].to_numpy(dtype=np.float32)
        X_val_raw = val_df[FEATURE_COLUMNS].to_numpy(dtype=np.float32)
        y_val = val_df["landslide_event"].to_numpy(dtype=np.float32)
        X_test_raw = test_df[FEATURE_COLUMNS].to_numpy(dtype=np.float32)
        y_test = test_df["landslide_event"].to_numpy(dtype=np.float32)

        # Fit preprocessing strictly on training split (leakage prevention)
        self._fit_preprocessor(X_train_raw)
        X_train, _ = self._transform(X_train_raw)
        X_val, _ = self._transform(X_val_raw)
        X_test, _ = self._transform(X_test_raw)

        pos_count = float(np.sum(y_train == 1.0))
        neg_count = float(np.sum(y_train == 0.0))
        pos_weight = torch.tensor([neg_count / max(pos_count, 1.0)], dtype=torch.float32)

        model = LandslideMLP(input_dim=len(FEATURE_COLUMNS), dropout_rate=0.15)
        criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
        optimizer = torch.optim.AdamW(model.parameters(), lr=2.5e-3, weight_decay=1e-4)
        scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)

        train_loader = DataLoader(
            TensorDataset(torch.from_numpy(X_train), torch.from_numpy(y_train)),
            batch_size=64,
            shuffle=True,
        )

        best_val_loss = float("inf")
        best_state = None
        history: List[Dict[str, float]] = []

        X_val_t = torch.from_numpy(X_val)
        y_val_t = torch.from_numpy(y_val)

        for epoch in range(1, epochs + 1):
            model.train()
            epoch_loss = 0.0
            n_batches = 0
            for xb, yb in train_loader:
                optimizer.zero_grad()
                logits = model(xb)
                loss = criterion(logits, yb)
                loss.backward()
                optimizer.step()
                epoch_loss += float(loss.item())
                n_batches += 1
            scheduler.step()

            model.eval()
            with torch.no_grad():
                val_logits = model(X_val_t)
                val_loss = float(criterion(val_logits, y_val_t).item())
                val_prob = torch.sigmoid(val_logits).numpy()

            val_metrics = compute_binary_metrics(y_val, val_prob)
            if val_loss < best_val_loss:
                best_val_loss = val_loss
                best_state = {k: v.clone() for k, v in model.state_dict().items()}

            history.append({
                "epoch": epoch,
                "train_loss": round(epoch_loss / max(n_batches, 1), 4),
                "val_loss": round(val_loss, 4),
                "val_roc_auc": val_metrics["roc_auc"],
                "val_f1": val_metrics["f1_score"],
            })

        if best_state is not None:
            model.load_state_dict(best_state)
        model.eval()
        self.model = model

        # Evaluate on strictly held-out test clusters
        with torch.no_grad():
            test_probs = torch.sigmoid(model(torch.from_numpy(X_test))).numpy()

        test_metrics = compute_binary_metrics(y_test, test_probs, threshold=0.5)
        perm_importance = self._compute_permutation_importance(X_test, y_test, test_metrics["roc_auc"], seed=seed)

        self.test_predictions_cache = (y_test, test_probs, test_df)

        self.report = {
            "model_architecture": {
                "type": "Multi-Layer Perceptron (PyTorch)",
                "layers": [
                    {"name": "Input Layer", "units": len(FEATURE_COLUMNS), "details": "8 standardized sensor features"},
                    {"name": "Hidden Layer 1", "units": 64, "details": "Linear + LayerNorm + GELU + Dropout(0.15)"},
                    {"name": "Hidden Layer 2", "units": 32, "details": "Linear + LayerNorm + GELU + Dropout(0.15)"},
                    {"name": "Hidden Layer 3", "units": 16, "details": "Linear + GELU"},
                    {"name": "Output Layer", "units": 1, "details": "Logit -> Sigmoid probability [0, 1]"},
                ],
                "total_parameters": int(sum(p.numel() for p in model.parameters())),
                "loss_function": "BCEWithLogitsLoss (class-imbalance weighted)",
                "pos_weight": round(float(pos_weight.item()), 3),
                "optimizer": "AdamW (lr=0.0025, weight_decay=1e-4, CosineAnnealingLR)",
                "uncertainty_method": "Monte Carlo Dropout (25 stochastic forward passes)",
            },
            "validation_methodology": {
                "split_strategy": "Spatial Cluster Group Split (by cluster_id)",
                "leakage_prevention": [
                    "Train, validation, and test splits contain strictly disjoint terrain clusters.",
                    "Median imputation statistics and Z-score scalers are fit exclusively on the training split.",
                ],
                "train_samples": int(len(train_df)),
                "val_samples": int(len(val_df)),
                "test_samples": int(len(test_df)),
                "train_positive_rate": round(float(y_train.mean()), 4),
                "test_positive_rate": round(float(y_test.mean()), 4),
                "is_synthetic_benchmark": bool(df.get("is_synthetic", pd.Series([True])).iloc[0]),
            },
            "test_metrics": test_metrics,
            "permutation_importance": perm_importance,
            "training_history": history,
            "feature_stats": {
                col: {
                    "label": FEATURE_METADATA[col]["label"],
                    "unit": FEATURE_METADATA[col]["unit"],
                    "train_median": round(float(self.medians[i]), 3),
                    "train_mean": round(float(self.mean[i]), 3),
                    "train_std": round(float(self.std[i]), 3),
                }
                for i, col in enumerate(FEATURE_COLUMNS)
            },
        }

        self.save()
        return self.report

    def _compute_permutation_importance(
        self, X_test: np.ndarray, y_test: np.ndarray, baseline_auc: float, seed: int = 42
    ) -> List[Dict[str, Any]]:
        assert self.model is not None
        rng = np.random.default_rng(seed)
        results = []
        raw_drops = []

        for idx, col in enumerate(FEATURE_COLUMNS):
            drops = []
            for _ in range(5):
                X_perm = X_test.copy()
                X_perm[:, idx] = rng.permutation(X_perm[:, idx])
                with torch.no_grad():
                    probs = torch.sigmoid(self.model(torch.from_numpy(X_perm))).numpy()
                perm_auc = compute_binary_metrics(y_test, probs)["roc_auc"]
                drops.append(max(0.0, baseline_auc - perm_auc))
            mean_drop = float(np.mean(drops))
            raw_drops.append(mean_drop)
            results.append({
                "feature": col,
                "label": FEATURE_METADATA[col]["label"],
                "auc_drop": round(mean_drop, 4),
            })

        total_drop = max(sum(raw_drops), 1e-9)
        for item, drop in zip(results, raw_drops):
            item["normalized_importance"] = round(drop / total_drop, 4)

        results.sort(key=lambda r: r["auc_drop"], reverse=True)
        return results

    def save(self) -> None:
        if self.model is None:
            return
        torch.save(
            {
                "state_dict": self.model.state_dict(),
                "medians": self.medians,
                "mean": self.mean,
                "std": self.std,
                "feature_min": self.feature_min,
                "feature_max": self.feature_max,
            },
            self.model_path,
        )
        with open(self.report_path, "w", encoding="utf-8") as f:
            json.dump(self.report, f, indent=2)

    def load(self) -> bool:
        if not self.model_path.exists() or not self.report_path.exists():
            return False
        ckpt = torch.load(self.model_path, map_location="cpu", weights_only=False)
        model = LandslideMLP(input_dim=len(FEATURE_COLUMNS), dropout_rate=0.15)
        model.load_state_dict(ckpt["state_dict"])
        model.eval()
        self.model = model
        self.medians = ckpt["medians"]
        self.mean = ckpt["mean"]
        self.std = ckpt["std"]
        self.feature_min = ckpt["feature_min"]
        self.feature_max = ckpt["feature_max"]
        with open(self.report_path, "r", encoding="utf-8") as f:
            self.report = json.load(f)
        return True

    def predict(self, inputs: Dict[str, Optional[float]], mc_samples: int = 25) -> Dict[str, Any]:
        """Run deterministic prediction + MC Dropout uncertainty + Autograd local sensitivity."""
        if self.model is None:
            raise RuntimeError("ANN model is not loaded or trained.")

        raw_vals = np.array(
            [np.nan if inputs.get(col) is None else float(inputs[col]) for col in FEATURE_COLUMNS],
            dtype=np.float32,
        ).reshape(1, -1)

        X_norm, missing_mask = self._transform(raw_vals)
        imputed_fields = [FEATURE_COLUMNS[i] for i in range(len(FEATURE_COLUMNS)) if missing_mask[0, i]]

        # Out-of-range detection against training envelope
        X_imp = np.where(missing_mask, self.medians, raw_vals)[0]
        out_of_bounds = [
            FEATURE_COLUMNS[i]
            for i in range(len(FEATURE_COLUMNS))
            if X_imp[i] < self.feature_min[i] or X_imp[i] > self.feature_max[i]
        ]

        # Deterministic forward pass + Autograd local input sensitivity
        self.model.eval()
        x_tensor = torch.tensor(X_norm, dtype=torch.float32, requires_grad=True)
        logit = self.model(x_tensor)
        prob = torch.sigmoid(logit)[0]
        prob.backward()
        grads = x_tensor.grad.detach().numpy()[0]

        det_prob = float(prob.detach().item())

        # Monte Carlo Dropout forward passes for epistemic uncertainty
        self.model.train()
        mc_probs = []
        with torch.no_grad():
            x_mc = torch.from_numpy(np.repeat(X_norm, mc_samples, axis=0))
            logits_mc = self.model(x_mc)
            mc_probs = torch.sigmoid(logits_mc).numpy()
        self.model.eval()

        epistemic_std = float(np.std(mc_probs))
        # Confidence combines low MC variance minus missing/OOD penalties
        base_conf = 1.0 - min(0.55, epistemic_std * 3.0)
        missing_penalty = 0.06 * len(imputed_fields)
        ood_penalty = 0.05 * len(out_of_bounds)
        confidence = float(np.clip(base_conf - missing_penalty - ood_penalty, 0.25, 0.99))

        # Local sensitivity (gradient w.r.t standardized feature: positive means increasing feature increases risk)
        abs_grads = np.abs(grads)
        grad_sum = max(float(np.sum(abs_grads)), 1e-9)
        local_sensitivity = []
        for i, col in enumerate(FEATURE_COLUMNS):
            local_sensitivity.append({
                "feature": col,
                "label": FEATURE_METADATA[col]["label"],
                "value": None if inputs.get(col) is None else round(float(inputs[col]), 3),
                "effective_value": round(float(X_imp[i]), 3),
                "imputed": col in imputed_fields,
                "unit": FEATURE_METADATA[col]["unit"],
                "z_score": round(float(X_norm[0, i]), 3),
                "gradient_sensitivity": round(float(grads[i]), 4),
                "relative_contribution": round(float(abs_grads[i] / grad_sum), 4),
                "direction": "increases_risk" if grads[i] >= 0 else "reduces_risk",
            })
        local_sensitivity.sort(key=lambda s: abs(s["gradient_sensitivity"]), reverse=True)

        return {
            "probability": round(det_prob, 4),
            "risk_score": round(det_prob * 100.0, 2),
            "mc_mean_score": round(float(np.mean(mc_probs)) * 100.0, 2),
            "epistemic_uncertainty": round(epistemic_std, 4),
            "confidence": round(confidence, 4),
            "imputed_fields": imputed_fields,
            "out_of_bounds_fields": out_of_bounds,
            "local_sensitivity": local_sensitivity,
        }
