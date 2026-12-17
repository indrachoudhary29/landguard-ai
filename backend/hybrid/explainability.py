"""Deterministic Explainable AI (XAI) Engine for Hybrid Neuro-Fuzzy Predictions.

Generates:
- Feature contribution breakdown grounded directly in PyTorch autograd sensitivity
- Activated Mamdani fuzzy rule summary
- Fusion weight attribution (alpha * ANN + (1 - alpha) * Fuzzy)
- Delta comparison against previous prediction for the same station or session
- Deterministic natural-language reasoning (no fabricated claims or random text)
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from config import FEATURE_METADATA


def build_explanation(
    inputs: Dict[str, Optional[float]],
    ann_result: Dict[str, Any],
    fuzzy_result: Dict[str, Any],
    hybrid_result: Dict[str, Any],
    risk_meta: Dict[str, Any],
    previous_prediction: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Assemble transparent, mathematically grounded XAI explanation for a prediction."""
    alpha = hybrid_result["alpha"]
    ann_score = ann_result["risk_score"]
    fuzzy_score = fuzzy_result["fuzzy_risk"]
    final_score = hybrid_result["hybrid_risk"]

    ann_contribution = round(alpha * ann_score, 2)
    fuzzy_contribution = round((1.0 - alpha) * fuzzy_score, 2)

    # Top environmental contributors from actual PyTorch gradient sensitivity
    sens = ann_result["local_sensitivity"]
    top_factors = sens[:4]

    # Top activated fuzzy rules
    top_rules = fuzzy_result["activated_rules"][:4]

    # Delta vs previous prediction
    delta_info: Optional[Dict[str, Any]] = None
    if previous_prediction is not None:
        prev_score = float(previous_prediction.get("hybrid_risk", final_score))
        diff = round(final_score - prev_score, 2)
        prev_inputs = previous_prediction.get("inputs", {})
        changed_params = []
        for col, meta in FEATURE_METADATA.items():
            curr_val = inputs.get(col)
            prev_val = prev_inputs.get(col)
            if curr_val is not None and prev_val is not None:
                pdiff = round(float(curr_val) - float(prev_val), 2)
                if abs(pdiff) >= 0.1:
                    changed_params.append({
                        "feature": col,
                        "label": meta["label"],
                        "delta": pdiff,
                        "unit": meta["unit"],
                    })
        changed_params.sort(key=lambda x: abs(x["delta"]), reverse=True)
        delta_info = {
            "previous_hybrid_risk": round(prev_score, 2),
            "previous_risk_level": previous_prediction.get("risk_level", "UNKNOWN"),
            "risk_delta": diff,
            "trend": "increasing" if diff > 0.5 else ("decreasing" if diff < -0.5 else "stable"),
            "changed_parameters": changed_params[:4],
        }

    # Deterministic natural-language explanation
    driver_phrases = [
        f"{f['label']} ({f['effective_value']} {f['unit']}, sensitivity {f['gradient_sensitivity']:+.2f})"
        for f in top_factors[:3]
    ]
    rules_phrase = (
        "; ".join(f"{r['rule_id']} ({r['expression']}, strength {r['firing_strength']:.2f})" for r in top_rules[:2])
        if top_rules
        else "No primary rule strongly activated; fallback continuous interpolation applied"
    )

    divergence = round(abs(ann_score - fuzzy_score), 2)
    agreement_note = (
        "Both ANN and Mamdani fuzzy engines show strong agreement."
        if divergence <= 12.0
        else f"Moderate divergence ({divergence} pts) between data-driven ANN and expert fuzzy rules; hybrid fusion balances both perspectives."
    )

    delta_sentence = ""
    if delta_info is not None:
        sign = "+" if delta_info["risk_delta"] >= 0 else ""
        delta_sentence = (
            f" Compared to the previous assessment ({delta_info['previous_hybrid_risk']:.1f}), "
            f"risk changed by {sign}{delta_info['risk_delta']:.1f} points ({delta_info['trend']})."
        )

    imputed_note = ""
    if ann_result["imputed_fields"]:
        imputed_note = (
            f" Note: Missing telemetry for {', '.join(ann_result['imputed_fields'])} "
            f"was handled via training-median/neutral fallback, lowering model confidence."
        )

    narrative = (
        f"LANDGUARD Hybrid Engine classified conditions as {risk_meta['level']} ({risk_meta['label']}) "
        f"with a final risk score of {final_score:.1f}/100. "
        f"The PyTorch ANN predicted {ann_score:.1f}/100 (confidence {ann_result['confidence']*100:.0f}%), "
        f"driven primarily by {', '.join(driver_phrases)}. "
        f"The Mamdani Fuzzy Inference System scored {fuzzy_score:.1f}/100 ({fuzzy_result['dominant_linguistic_risk']}), "
        f"with top activated rules: {rules_phrase}. "
        f"Using fusion weight alpha={alpha:.2f}, Final Risk = {alpha:.2f}*{ann_score:.1f} + {1-alpha:.2f}*{fuzzy_score:.1f} "
        f"= {ann_contribution:.1f} + {fuzzy_contribution:.1f} = {final_score:.1f}. "
        f"{agreement_note}{delta_sentence}{imputed_note}"
    )

    return {
        "narrative": narrative,
        "fusion_breakdown": {
            "alpha": alpha,
            "ann_weight_pct": round(alpha * 100, 1),
            "fuzzy_weight_pct": round((1.0 - alpha) * 100, 1),
            "ann_contribution": ann_contribution,
            "fuzzy_contribution": fuzzy_contribution,
            "model_divergence": divergence,
            "agreement_status": "HIGH_AGREEMENT" if divergence <= 12.0 else ("MODERATE_DIVERGENCE" if divergence <= 25.0 else "HIGH_DIVERGENCE"),
        },
        "top_contributing_factors": top_factors,
        "top_activated_rules": top_rules,
        "delta_from_previous": delta_info,
        "recommended_precautions": risk_meta["precautions"],
        "administrative_response": risk_meta["admin_response"],
        "warning_message": risk_meta["warning_message"],
    }
