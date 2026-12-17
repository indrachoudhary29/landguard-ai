"""Research-Grade Experimental Evaluation & Ablation Module for LANDGUARD AI.

Strict Methodology:
1. Partition dataset by spatial cluster_id into Train (65%), Validation (15%), and Test (20%).
2. Select optimal fusion weight alpha* strictly on the Validation split (no test leakage).
3. Evaluate ANN-only, Mamdani Fuzzy-only, Hybrid (Demo alpha=0.60), and Hybrid (Val-Selected alpha*)
   on IDENTICAL held-out test observations (all test_df samples).
4. Execute genuine ablation experiments (unweighted loss, dropped pore pressure, dropped vibration,
   dropped rainfall intensity) under identical cluster splits.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

from config import ARTIFACTS_DIR, DEFAULT_ALPHA, FEATURE_COLUMNS
from fuzzy.mamdani_engine import MamdaniFuzzyEngine
from ml.ann_engine import ANNEngine, LandslideMLP, compute_binary_metrics


def _predict_batch_ann(ann_engine: ANNEngine, df_slice: pd.DataFrame) -> np.ndarray:
    assert ann_engine.model is not None
    X_raw = df_slice[FEATURE_COLUMNS].to_numpy(dtype=np.float32)
    X_norm, _ = ann_engine._transform(X_raw)
    ann_engine.model.eval()
    with torch.no_grad():
        probs = torch.sigmoid(ann_engine.model(torch.from_numpy(X_norm))).numpy()
    return probs.astype(float)


def _predict_batch_fuzzy(fuzzy_engine: MamdaniFuzzyEngine, df_slice: pd.DataFrame) -> np.ndarray:
    probs = []
    for _, row in df_slice.iterrows():
        inp = {col: (None if pd.isna(row[col]) else float(row[col])) for col in FEATURE_COLUMNS}
        probs.append(fuzzy_engine.infer(inp)["fuzzy_risk"] / 100.0)
    return np.asarray(probs, dtype=float)


def _train_ablation_ann(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    drop_feature: Optional[str] = None,
    use_class_weight: bool = True,
    dropout_rate: float = 0.15,
    epochs: int = 45,
    seed: int = 42,
) -> Dict[str, Any]:
    """Train a controlled ablation variant of the ANN on identical spatial splits."""
    torch.manual_seed(seed)
    np.random.seed(seed)

    cols = [c for c in FEATURE_COLUMNS if c != drop_feature]
    X_tr = train_df[cols].to_numpy(dtype=np.float32)
    y_tr = train_df["landslide_event"].to_numpy(dtype=np.float32)
    X_va = val_df[cols].to_numpy(dtype=np.float32)
    y_va = val_df["landslide_event"].to_numpy(dtype=np.float32)
    X_te = test_df[cols].to_numpy(dtype=np.float32)
    y_te = test_df["landslide_event"].to_numpy(dtype=np.float32)

    medians = np.nanmedian(X_tr, axis=0).astype(np.float32)
    X_tr_imp = np.where(np.isnan(X_tr), medians, X_tr)
    mean = np.mean(X_tr_imp, axis=0).astype(np.float32)
    std = np.maximum(np.std(X_tr_imp, axis=0), 1e-6).astype(np.float32)

    def prep(arr: np.ndarray) -> np.ndarray:
        return (np.where(np.isnan(arr), medians, arr) - mean) / std

    X_tr_n = prep(X_tr)
    X_va_n = prep(X_va)
    X_te_n = prep(X_te)

    pos_count = float(np.sum(y_tr == 1.0))
    neg_count = float(np.sum(y_tr == 0.0))
    pos_weight = torch.tensor([neg_count / max(pos_count, 1.0)], dtype=torch.float32) if use_class_weight else None

    model = LandslideMLP(input_dim=len(cols), dropout_rate=dropout_rate)
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight) if pos_weight is not None else nn.BCEWithLogitsLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=2.5e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)

    loader = DataLoader(TensorDataset(torch.from_numpy(X_tr_n), torch.from_numpy(y_tr)), batch_size=64, shuffle=True)

    best_val_loss = float("inf")
    best_state = None
    X_va_t = torch.from_numpy(X_va_n)
    y_va_t = torch.from_numpy(y_va)

    for _ in range(epochs):
        model.train()
        for xb, yb in loader:
            optimizer.zero_grad()
            loss = criterion(model(xb), yb)
            loss.backward()
            optimizer.step()
        scheduler.step()
        model.eval()
        with torch.no_grad():
            vloss = float(criterion(model(X_va_t), y_va_t).item())
        if vloss < best_val_loss:
            best_val_loss = vloss
            best_state = {k: v.clone() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict(best_state)
    model.eval()
    with torch.no_grad():
        te_probs = torch.sigmoid(model(torch.from_numpy(X_te_n))).numpy()
    return compute_binary_metrics(y_te, te_probs, threshold=0.5)


def run_experimental_evaluation(
    df: pd.DataFrame,
    ann_engine: ANNEngine,
    fuzzy_engine: MamdaniFuzzyEngine,
    save_path: Path | None = None,
) -> Dict[str, Any]:
    """Run leakage-free validation alpha selection, test comparison, and ablation study."""
    train_df, val_df, test_df = ann_engine._split_by_cluster(df, seed=42)

    y_val = val_df["landslide_event"].to_numpy(dtype=int)
    y_test = test_df["landslide_event"].to_numpy(dtype=int)

    val_ann_p = _predict_batch_ann(ann_engine, val_df)
    val_fuz_p = _predict_batch_fuzzy(fuzzy_engine, val_df)

    test_ann_p = _predict_batch_ann(ann_engine, test_df)
    test_fuz_p = _predict_batch_fuzzy(fuzzy_engine, test_df)

    # 1. Validation-only Alpha Selection & Sensitivity Sweep (zero test leakage)
    val_alpha_sweep: List[Dict[str, Any]] = []
    test_alpha_sweep: List[Dict[str, Any]] = []

    for a in np.linspace(0.0, 1.0, 11):
        a_val = round(float(a), 1)
        val_comb = a_val * val_ann_p + (1.0 - a_val) * val_fuz_p
        vm = compute_binary_metrics(y_val, val_comb, threshold=0.5)
        val_alpha_sweep.append({
            "alpha": a_val,
            "accuracy": vm["accuracy"],
            "precision": vm["precision"],
            "recall": vm["recall"],
            "f1_score": vm["f1_score"],
            "roc_auc": vm["roc_auc"],
            "pr_auc": vm["pr_auc"],
            "brier_score": vm["brier_score"],
            "ece": vm["ece"],
        })

        test_comb = a_val * test_ann_p + (1.0 - a_val) * test_fuz_p
        tm = compute_binary_metrics(y_test, test_comb, threshold=0.5)
        test_alpha_sweep.append({
            "alpha": a_val,
            "accuracy": tm["accuracy"],
            "precision": tm["precision"],
            "recall": tm["recall"],
            "f1_score": tm["f1_score"],
            "roc_auc": tm["roc_auc"],
            "pr_auc": tm["pr_auc"],
            "brier_score": tm["brier_score"],
            "ece": tm["ece"],
            "is_default_demo": abs(a_val - DEFAULT_ALPHA) < 1e-6,
        })

    # Select alpha* strictly from validation sweep (maximizing F1, then ROC-AUC, excluding pure extremes only if tied)
    best_val_entry = max(val_alpha_sweep, key=lambda r: (r["f1_score"], r["roc_auc"], -r["brier_score"]))
    val_selected_alpha = float(best_val_entry["alpha"])

    # Also find best strictly-hybrid validation alpha (0.1 <= alpha <= 0.9) for transparent research comparison
    hybrid_only_val = [r for r in val_alpha_sweep if 0.1 <= r["alpha"] <= 0.9]
    best_hybrid_val_entry = max(hybrid_only_val, key=lambda r: (r["f1_score"], r["roc_auc"], -r["brier_score"]))
    val_selected_hybrid_alpha = float(best_hybrid_val_entry["alpha"])

    # 2. Identical Held-Out Test Set Evaluation across all models (n = len(test_df))
    models_spec = [
        ("ANN-Only (α = 1.00)", 1.0, test_ann_p),
        ("Mamdani Fuzzy-Only (α = 0.00)", 0.0, test_fuz_p),
        (f"Hybrid Demo (α = {DEFAULT_ALPHA:.2f})", DEFAULT_ALPHA, DEFAULT_ALPHA * test_ann_p + (1.0 - DEFAULT_ALPHA) * test_fuz_p),
        (
            f"Hybrid Val-Optimal (α* = {val_selected_hybrid_alpha:.2f})",
            val_selected_hybrid_alpha,
            val_selected_hybrid_alpha * test_ann_p + (1.0 - val_selected_hybrid_alpha) * test_fuz_p,
        ),
    ]

    model_comparison: Dict[str, Any] = {}
    comparison_table: List[Dict[str, Any]] = []
    for name, a_val, probs in models_spec:
        m = compute_binary_metrics(y_test, probs, threshold=0.5)
        model_comparison[name] = {"alpha": a_val, **m}
        comparison_table.append({
            "model": name,
            "alpha": a_val,
            "accuracy": m["accuracy"],
            "precision": m["precision"],
            "recall": m["recall"],
            "f1_score": m["f1_score"],
            "specificity": m["specificity"],
            "roc_auc": m["roc_auc"],
            "pr_auc": m["pr_auc"],
            "brier_score": m["brier_score"],
            "ece": m["ece"],
            "confusion_matrix": m["confusion_matrix"],
        })

    # 3. Ablation Study on identical test_df
    full_ann_m = model_comparison["ANN-Only (α = 1.00)"]
    ablation_specs = [
        ("Full ANN (8 features, class-weighted, dropout=0.15)", full_ann_m),
        ("w/o Class Weighting (pos_weight=1.0)", _train_ablation_ann(train_df, val_df, test_df, use_class_weight=False)),
        ("w/o Pore Water Pressure", _train_ablation_ann(train_df, val_df, test_df, drop_feature="pore_water_pressure")),
        ("w/o Ground Vibration", _train_ablation_ann(train_df, val_df, test_df, drop_feature="ground_vibration")),
        ("w/o Rainfall Intensity", _train_ablation_ann(train_df, val_df, test_df, drop_feature="rainfall_intensity")),
        ("w/o Dropout Regularization (dropout=0.0)", _train_ablation_ann(train_df, val_df, test_df, dropout_rate=0.0)),
    ]

    ablation_study = []
    for label, m in ablation_specs:
        ablation_study.append({
            "variant": label,
            "roc_auc": m["roc_auc"],
            "pr_auc": m["pr_auc"],
            "f1_score": m["f1_score"],
            "recall": m["recall"],
            "precision": m["precision"],
            "brier_score": m["brier_score"],
            "ece": m["ece"],
            "delta_auc_vs_full": round(m["roc_auc"] - full_ann_m["roc_auc"], 4),
            "delta_f1_vs_full": round(m["f1_score"] - full_ann_m["f1_score"], 4),
        })

    result = {
        "evaluation_protocol": {
            "test_samples": int(len(test_df)),
            "val_samples": int(len(val_df)),
            "train_samples": int(len(train_df)),
            "split_strategy": "Spatial Cluster Group Split (disjoint cluster_id partitions)",
            "val_selected_overall_alpha": val_selected_alpha,
            "val_selected_hybrid_alpha": val_selected_hybrid_alpha,
            "default_demo_alpha": DEFAULT_ALPHA,
            "is_synthetic_benchmark": bool(df.get("is_synthetic", pd.Series([True])).iloc[0]),
        },
        "comparison_table": comparison_table,
        "model_details": model_comparison,
        "validation_alpha_sweep": val_alpha_sweep,
        "test_alpha_sweep": test_alpha_sweep,
        "ablation_study": ablation_study,
    }

    out_path = save_path or (ARTIFACTS_DIR / "experimental_evaluation.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2)

    return result
