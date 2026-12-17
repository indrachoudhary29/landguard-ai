"""Comprehensive test suite for LANDGUARD AI backend, ML, Fuzzy, Hybrid, and API."""

from pathlib import Path
import sys
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fuzzy.mamdani_engine import MamdaniFuzzyEngine
from hybrid.fusion_engine import HybridNeuroFuzzyEngine, classify_risk
from ml.dataset_generator import generate_synthetic_landslide_dataset
from ml.ann_engine import ANNEngine
from iot.sensor_simulator import IoTSensorSimulator
from main import app


def test_fuzzy_engine_extremes_and_centroid():
    fuzzy = MamdaniFuzzyEngine()
    low_res = fuzzy.infer({
        "rainfall_intensity": 2.0,
        "soil_moisture": 15.0,
        "slope_angle": 8.0,
        "ground_vibration": 0.3,
        "pore_water_pressure": 8.0,
    })
    high_res = fuzzy.infer({
        "rainfall_intensity": 120.0,
        "soil_moisture": 94.0,
        "slope_angle": 55.0,
        "ground_vibration": 10.5,
        "pore_water_pressure": 105.0,
    })
    assert 0.0 <= low_res["fuzzy_risk"] < 30.0
    assert high_res["fuzzy_risk"] > 78.0
    assert low_res["active_rule_count"] >= 1
    assert high_res["active_rule_count"] >= 1
    assert high_res["dominant_linguistic_risk"] == "Critical"


def test_ann_leakage_free_split_and_prediction(tmp_path):
    df, meta = generate_synthetic_landslide_dataset(n_samples=900, seed=7)
    assert meta.is_synthetic is True
    engine = ANNEngine(tmp_path)
    train_df, val_df, test_df = engine._split_by_cluster(df, seed=7)

    # Strictly disjoint spatial clusters
    assert set(train_df["cluster_id"]).isdisjoint(set(val_df["cluster_id"]))
    assert set(train_df["cluster_id"]).isdisjoint(set(test_df["cluster_id"]))
    assert set(val_df["cluster_id"]).isdisjoint(set(test_df["cluster_id"]))

    report = engine.train(df, epochs=20, seed=7)
    assert report["test_metrics"]["roc_auc"] > 0.75
    assert len(report["permutation_importance"]) == 8

    # Inference with missing pore_water_pressure should impute and lower confidence
    pred_full = engine.predict({
        "rainfall_intensity": 80.0,
        "cumulative_rainfall": 240.0,
        "soil_moisture": 84.0,
        "ground_vibration": 3.5,
        "slope_angle": 44.0,
        "soil_saturation": 86.0,
        "temperature": 16.0,
        "pore_water_pressure": 78.0,
    })
    pred_missing = engine.predict({
        "rainfall_intensity": 80.0,
        "cumulative_rainfall": 240.0,
        "soil_moisture": 84.0,
        "ground_vibration": 3.5,
        "slope_angle": 44.0,
        "soil_saturation": 86.0,
        "temperature": 16.0,
        "pore_water_pressure": None,
    })
    assert "pore_water_pressure" in pred_missing["imputed_fields"]
    assert pred_missing["confidence"] < pred_full["confidence"]


def test_hybrid_fusion_and_xai(tmp_path):
    df, _ = generate_synthetic_landslide_dataset(n_samples=600, seed=11)
    ann = ANNEngine(tmp_path)
    ann.train(df, epochs=15, seed=11)
    fuzzy = MamdaniFuzzyEngine()
    hybrid = HybridNeuroFuzzyEngine(ann, fuzzy)

    inp = {
        "rainfall_intensity": 72.0,
        "cumulative_rainfall": 210.0,
        "soil_moisture": 80.0,
        "ground_vibration": 3.2,
        "slope_angle": 40.0,
        "soil_saturation": 82.0,
        "temperature": 16.0,
        "pore_water_pressure": 74.0,
    }
    res = hybrid.predict(inp, alpha=0.6)
    expected = round(0.6 * res["ann_risk"] + 0.4 * res["fuzzy_risk"], 2)
    assert abs(res["hybrid_risk"] - expected) <= 0.05
    assert res["risk_level"] in ("GREEN", "YELLOW", "ORANGE", "RED")
    assert len(res["explanation"]["narrative"]) > 40
    assert len(res["explanation"]["top_contributing_factors"]) == 4


def test_iot_simulator_faults():
    sim = IoTSensorSimulator(seed=5)
    sim.set_fault("ST-01", "missing_pore_pressure")
    snap = sim.step_station("ST-01")
    assert snap["is_simulated"] is True
    assert "pore_water_pressure" in snap["missing_fields"]
    assert snap["sensor_health"]["pore_water_pressure"] == "MISSING"


def test_risk_classification_tiers():
    assert classify_risk(10.0)["level"] == "GREEN"
    assert classify_risk(42.0)["level"] == "YELLOW"
    assert classify_risk(65.0)["level"] == "ORANGE"
    assert classify_risk(88.0)["level"] == "RED"


def test_fastapi_endpoints():
    with TestClient(app) as client:
        r_health = client.get("/api/health")
        assert r_health.status_code == 200
        assert r_health.json()["ann_loaded"] is True

        r_over = client.get("/api/overview")
        assert r_over.status_code == 200
        assert len(r_over.json()["stations"]) == 5

        r_pred = client.post("/api/predict", json={
            "inputs": {
                "rainfall_intensity": 95.0,
                "cumulative_rainfall": 300.0,
                "soil_moisture": 88.0,
                "ground_vibration": 5.2,
                "slope_angle": 46.0,
                "soil_saturation": 90.0,
                "temperature": 15.0,
                "pore_water_pressure": 92.0,
            },
            "alpha": 0.6,
        })
        assert r_pred.status_code == 200
        data = r_pred.json()
        assert data["risk_level"] in ("ORANGE", "RED")
        assert "explanation" in data

        r_scen = client.post("/api/predict/scenarios", json={"slope_angle": 40.0, "alpha": 0.6})
        assert r_scen.status_code == 200
        assert len(r_scen.json()["scenarios"]) == 3

        r_fuzzy = client.get("/api/fuzzy/definitions")
        assert r_fuzzy.status_code == 200
        assert len(r_fuzzy.json()["rules"]) >= 25

        r_ann = client.get("/api/ann/insights")
        assert r_ann.status_code == 200
        ann_json = r_ann.json()
        assert "test_metrics" in ann_json
        assert "ece" in ann_json["test_metrics"]
        assert "pr_curve" in ann_json["test_metrics"]

        r_eval = client.get("/api/evaluation")
        assert r_eval.status_code == 200
        eval_json = r_eval.json()
        assert len(eval_json["comparison_table"]) == 4
        assert len(eval_json["ablation_study"]) >= 5
        assert len(eval_json["validation_alpha_sweep"]) == 11

        r_csv = client.get("/api/history/export.csv")
        assert r_csv.status_code == 200
        assert "rainfall_intensity" in r_csv.text
