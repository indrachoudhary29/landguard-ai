"""Hybrid Neuro-Fuzzy Fusion Engine.

Combines data-driven PyTorch ANN probability predictions with expert Mamdani Fuzzy Logic scores:
    Final Risk = alpha * ANN_Risk + (1 - alpha) * Fuzzy_Risk

Also runs an empirical validation sweep across alpha in [0.0, 0.1, ..., 1.0] on the held-out
spatial test clusters so the user can inspect how alpha affects ROC-AUC, F1, and Brier score
rather than treating alpha=0.60 as an unverified magic number.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd

from config import DEFAULT_ALPHA, FEATURE_COLUMNS, RISK_LEVELS
from ml.ann_engine import ANNEngine, compute_binary_metrics
from fuzzy.mamdani_engine import MamdaniFuzzyEngine
from hybrid.explainability import build_explanation


def classify_risk(score: float) -> Dict[str, Any]:
    """Map continuous risk score [0, 100] to GREEN / YELLOW / ORANGE / RED tier."""
    clamped = float(np.clip(score, 0.0, 100.0))
    for tier in RISK_LEVELS:
        if clamped <= tier["max_score"] or tier["level"] == "RED":
            return tier
    return RISK_LEVELS[0]


class HybridNeuroFuzzyEngine:
    """Orchestrates ANN inference, Mamdani fuzzy inference, alpha fusion, and XAI."""

    def __init__(self, ann_engine: ANNEngine, fuzzy_engine: MamdaniFuzzyEngine) -> None:
        self.ann = ann_engine
        self.fuzzy = fuzzy_engine
        self.alpha: float = DEFAULT_ALPHA
        self.alpha_benchmark: List[Dict[str, Any]] = []

    def set_alpha(self, alpha: float) -> float:
        self.alpha = float(np.clip(alpha, 0.0, 1.0))
        return self.alpha

    def predict(
        self,
        inputs: Dict[str, Optional[float]],
        alpha: Optional[float] = None,
        previous_prediction: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        used_alpha = float(np.clip(alpha if alpha is not None else self.alpha, 0.0, 1.0))

        ann_result = self.ann.predict(inputs)
        fuzzy_result = self.fuzzy.infer(inputs)

        ann_score = ann_result["risk_score"]
        fuzzy_score = fuzzy_result["fuzzy_risk"]
        hybrid_score = round(float(np.clip(used_alpha * ann_score + (1.0 - used_alpha) * fuzzy_score, 0.0, 100.0)), 2)

        risk_meta = classify_risk(hybrid_score)

        hybrid_summary = {
            "alpha": round(used_alpha, 2),
            "ann_risk": ann_score,
            "fuzzy_risk": fuzzy_score,
            "hybrid_risk": hybrid_score,
            "risk_level": risk_meta["level"],
            "risk_label": risk_meta["label"],
            "risk_color": risk_meta["color"],
            "risk_description": risk_meta["description"],
        }

        explanation = build_explanation(
            inputs=inputs,
            ann_result=ann_result,
            fuzzy_result=fuzzy_result,
            hybrid_result=hybrid_summary,
            risk_meta=risk_meta,
            previous_prediction=previous_prediction,
        )

        return {
            **hybrid_summary,
            "ann": ann_result,
            "fuzzy": fuzzy_result,
            "explanation": explanation,
            "inputs": {k: inputs.get(k) for k in FEATURE_COLUMNS},
        }

    def compute_alpha_validation_sweep(self, df: pd.DataFrame) -> List[Dict[str, Any]]:
        """Evaluate fusion weight alpha from 0.0 to 1.0 strictly on validation spatial clusters (no test leakage)."""
        if self.ann.model is None:
            return []

        _, val_df, _ = self.ann._split_by_cluster(df, seed=42)
        eval_df = val_df.reset_index(drop=True)
        y_true = eval_df["landslide_event"].to_numpy(dtype=int)

        ann_probs = []
        fuzzy_probs = []
        for _, row in eval_df.iterrows():
            inp = {col: (None if pd.isna(row[col]) else float(row[col])) for col in FEATURE_COLUMNS}
            ann_res = self.ann.predict(inp, mc_samples=5)
            fuz_res = self.fuzzy.infer(inp)
            ann_probs.append(ann_res["risk_score"] / 100.0)
            fuzzy_probs.append(fuz_res["fuzzy_risk"] / 100.0)

        ann_arr = np.asarray(ann_probs, dtype=float)
        fuz_arr = np.asarray(fuzzy_probs, dtype=float)

        sweep: List[Dict[str, Any]] = []
        for a in np.linspace(0.0, 1.0, 11):
            a_val = round(float(a), 1)
            combined = a_val * ann_arr + (1.0 - a_val) * fuz_arr
            metrics = compute_binary_metrics(y_true, combined, threshold=0.5)
            sweep.append({
                "alpha": a_val,
                "roc_auc": metrics["roc_auc"],
                "f1_score": metrics["f1_score"],
                "precision": metrics["precision"],
                "recall": metrics["recall"],
                "brier_score": metrics["brier_score"],
                "is_default_demo": abs(a_val - DEFAULT_ALPHA) < 1e-6,
            })

        self.alpha_benchmark = sweep
        return sweep
