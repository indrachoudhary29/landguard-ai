"""FastAPI Backend Server for LANDGUARD AI.

Provides:
- Hybrid Neuro-Fuzzy prediction REST endpoints
- Real-time WebSocket stream pushing multi-station IoT telemetry + predictions
- What-if simulation & scenario comparison (Normal / Heavy / Extreme rainfall)
- Mamdani fuzzy membership & rule explorer endpoints
- ANN model insights, metrics, confusion matrix, ROC curve & alpha validation sweep
- Dataset explorer & CSV sensor data export
- Alert history, threshold triggering, and acknowledgement workflow
- Hardware-ready ESP32/MQTT ingestion endpoint
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import csv
from datetime import datetime, timezone
import io
import json
from typing import Any, Dict, List, Optional, Set
from pathlib import Path
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles

from config import ARTIFACTS_DIR, DEFAULT_ALPHA, FEATURE_COLUMNS, FEATURE_METADATA, RISK_LEVELS
from database import AlertRecord, PredictionLogRecord, SensorReadingRecord, SessionLocal, init_db
from fuzzy.mamdani_engine import MamdaniFuzzyEngine
from hybrid.fusion_engine import HybridNeuroFuzzyEngine
from iot.sensor_simulator import IoTSensorSimulator, REGIME_TARGETS
from ml.ann_engine import ANNEngine
from ml.dataset_generator import load_or_create_dataset
from ml.evaluation import run_experimental_evaluation
import schemas


class ConnectionManager:
    def __init__(self) -> None:
        self.active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self.active.discard(ws)

    async def broadcast(self, message: Dict[str, Any]) -> None:
        dead: List[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.active.discard(ws)


ann_engine = ANNEngine(ARTIFACTS_DIR)
fuzzy_engine = MamdaniFuzzyEngine()
hybrid_engine = HybridNeuroFuzzyEngine(ann_engine, fuzzy_engine)
simulator = IoTSensorSimulator()
ws_manager = ConnectionManager()
dataset_df = None
dataset_meta = None
experimental_eval: Dict[str, Any] = {}
simulation_task: Optional[asyncio.Task] = None
last_alert_level_by_station: Dict[str, str] = {}


def _persist_station_step(station_id: str) -> Dict[str, Any]:
    """Advance one station, run Hybrid Neuro-Fuzzy prediction, persist telemetry & alerts."""
    st = simulator.stations[station_id]
    telemetry_pkg = simulator.step_station(station_id)
    prev_pred = st.last_prediction

    pred = hybrid_engine.predict(
        inputs=telemetry_pkg["inputs"],
        previous_prediction=prev_pred,
    )
    st.last_prediction = pred

    snapshot = {
        "station": telemetry_pkg["station"],
        "timestamp": telemetry_pkg["timestamp"],
        "is_simulated": True,
        "inputs": telemetry_pkg["inputs"],
        "missing_fields": telemetry_pkg["missing_fields"],
        "anomalies": telemetry_pkg["anomalies"],
        "sensor_health": telemetry_pkg["sensor_health"],
        "overall_sensor_status": telemetry_pkg["overall_sensor_status"],
        "prediction": pred,
    }
    st.history.append(snapshot)

    db = SessionLocal()
    new_alert: Optional[Dict[str, Any]] = None
    try:
        rec = SensorReadingRecord(
            station_id=station_id,
            station_name=st.name,
            is_simulated=True,
            rainfall_intensity=telemetry_pkg["inputs"]["rainfall_intensity"],
            cumulative_rainfall=telemetry_pkg["inputs"]["cumulative_rainfall"],
            soil_moisture=telemetry_pkg["inputs"]["soil_moisture"],
            ground_vibration=telemetry_pkg["inputs"]["ground_vibration"],
            slope_angle=telemetry_pkg["inputs"]["slope_angle"],
            soil_saturation=telemetry_pkg["inputs"]["soil_saturation"],
            temperature=telemetry_pkg["inputs"]["temperature"],
            pore_water_pressure=telemetry_pkg["inputs"]["pore_water_pressure"],
            ann_risk=pred["ann_risk"],
            fuzzy_risk=pred["fuzzy_risk"],
            hybrid_risk=pred["hybrid_risk"],
            alpha_used=pred["alpha"],
            risk_level=pred["risk_level"],
            confidence=pred["ann"]["confidence"],
            sensor_status=telemetry_pkg["overall_sensor_status"],
            anomalies_json=json.dumps(telemetry_pkg["anomalies"]),
            missing_fields_json=json.dumps(telemetry_pkg["missing_fields"]),
        )
        db.add(rec)

        # Generate alert when crossing into YELLOW/ORANGE/RED or escalating severity
        level_rank = {"GREEN": 0, "YELLOW": 1, "ORANGE": 2, "RED": 3}
        prev_lvl = last_alert_level_by_station.get(station_id, "GREEN")
        curr_lvl = pred["risk_level"]
        if curr_lvl in ("ORANGE", "RED") and (
            level_rank[curr_lvl] > level_rank[prev_lvl]
            or (curr_lvl == "RED" and st.step_count % 4 == 0)
        ):
            severity = "CRITICAL" if curr_lvl == "RED" else "HIGH"
            alert = AlertRecord(
                station_id=station_id,
                station_name=st.name,
                risk_level=curr_lvl,
                severity=severity,
                hybrid_risk=pred["hybrid_risk"],
                ann_risk=pred["ann_risk"],
                fuzzy_risk=pred["fuzzy_risk"],
                warning_message=pred["explanation"]["warning_message"],
                recommended_action=pred["explanation"]["administrative_response"],
                acknowledged=False,
                is_simulated=True,
            )
            db.add(alert)
            db.flush()
            new_alert = {
                "id": alert.id,
                "station_id": alert.station_id,
                "station_name": alert.station_name,
                "timestamp": telemetry_pkg["timestamp"],
                "risk_level": alert.risk_level,
                "severity": alert.severity,
                "hybrid_risk": alert.hybrid_risk,
                "warning_message": alert.warning_message,
                "acknowledged": False,
                "is_simulated": True,
            }
        elif curr_lvl == "YELLOW" and level_rank[curr_lvl] > level_rank[prev_lvl]:
            alert = AlertRecord(
                station_id=station_id,
                station_name=st.name,
                risk_level=curr_lvl,
                severity="MODERATE",
                hybrid_risk=pred["hybrid_risk"],
                ann_risk=pred["ann_risk"],
                fuzzy_risk=pred["fuzzy_risk"],
                warning_message=pred["explanation"]["warning_message"],
                recommended_action=pred["explanation"]["administrative_response"],
                acknowledged=False,
                is_simulated=True,
            )
            db.add(alert)
            db.flush()
            new_alert = {
                "id": alert.id,
                "station_id": alert.station_id,
                "station_name": alert.station_name,
                "timestamp": telemetry_pkg["timestamp"],
                "risk_level": alert.risk_level,
                "severity": alert.severity,
                "hybrid_risk": alert.hybrid_risk,
                "warning_message": alert.warning_message,
                "acknowledged": False,
                "is_simulated": True,
            }

        last_alert_level_by_station[station_id] = curr_lvl
        db.commit()
    finally:
        db.close()

    snapshot["new_alert"] = new_alert
    return snapshot


def step_all_stations() -> Dict[str, Any]:
    results = []
    alerts = []
    for st_id in simulator.stations:
        snap = _persist_station_step(st_id)
        results.append(snap)
        if snap.get("new_alert"):
            alerts.append(snap["new_alert"])
    return {
        "type": "telemetry_tick",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "is_running": simulator.is_running,
        "interval_seconds": simulator.interval_seconds,
        "alpha": hybrid_engine.alpha,
        "stations": results,
        "new_alerts": alerts,
    }


async def _simulation_loop() -> None:
    while True:
        try:
            if simulator.is_running:
                payload = await asyncio.to_thread(step_all_stations)
                await ws_manager.broadcast(payload)
        except Exception as exc:
            print(f"[Simulator Loop Error] {exc}")
        await asyncio.sleep(max(1.0, simulator.interval_seconds))


def bootstrap_system() -> None:
    """Initialize DB, load or train ANN model, load experimental evaluation, and seed initial readings."""
    global dataset_df, dataset_meta, experimental_eval
    init_db()
    dataset_df, dataset_meta = load_or_create_dataset()
    if not ann_engine.load():
        ann_engine.train(dataset_df, epochs=55, seed=42)
    eval_path = ARTIFACTS_DIR / "experimental_evaluation.json"
    if eval_path.exists():
        with open(eval_path, "r", encoding="utf-8") as f:
            experimental_eval = json.load(f)
    else:
        experimental_eval = run_experimental_evaluation(dataset_df, ann_engine, fuzzy_engine, save_path=eval_path)
    if not hybrid_engine.alpha_benchmark:
        hybrid_engine.alpha_benchmark = experimental_eval.get("validation_alpha_sweep", [])
    # Seed 8 initial historical ticks per station if histories are empty
    if len(simulator.stations["ST-01"].history) == 0:
        for _ in range(8):
            for st_id in simulator.stations:
                _persist_station_step(st_id)


@asynccontextmanager
async def lifespan(app: FastAPI):
    global simulation_task
    await asyncio.to_thread(bootstrap_system)
    simulation_task = asyncio.create_task(_simulation_loop())
    yield
    if simulation_task is not None:
        simulation_task.cancel()


app = FastAPI(
    title="LANDGUARD AI API",
    description="Hybrid Neuro-Fuzzy Landslide Early Warning & Decision Support System (Academic Prototype)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def get_health() -> Dict[str, Any]:
    return {
        "status": "ONLINE",
        "service": "LANDGUARD AI",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ann_loaded": ann_engine.model is not None,
        "fuzzy_rules_loaded": len(fuzzy_engine.rules),
        "alpha": hybrid_engine.alpha,
        "default_alpha_note": "alpha=0.60 is an initial demonstration default; see alpha validation sweep.",
        "simulator_running": simulator.is_running,
        "interval_seconds": simulator.interval_seconds,
        "prototype_disclaimer": "Academic research & decision-support prototype; NOT an officially certified emergency warning service.",
    }


@app.get("/api/overview")
def get_overview() -> Dict[str, Any]:
    stations_data = []
    for st_id, st in simulator.stations.items():
        latest = st.history[-1] if len(st.history) > 0 else _persist_station_step(st_id)
        stations_data.append({
            **latest,
            "trend": [
                {
                    "timestamp": h["timestamp"],
                    "hybrid_risk": h["prediction"]["hybrid_risk"],
                    "ann_risk": h["prediction"]["ann_risk"],
                    "fuzzy_risk": h["prediction"]["fuzzy_risk"],
                    "rainfall_intensity": h["inputs"]["rainfall_intensity"],
                    "soil_moisture": h["inputs"]["soil_moisture"],
                    "pore_water_pressure": h["inputs"]["pore_water_pressure"],
                }
                for h in list(st.history)[-25:]
            ],
        })

    db = SessionLocal()
    try:
        unack_count = db.query(AlertRecord).filter(AlertRecord.acknowledged.is_(False)).count()
        total_alerts = db.query(AlertRecord).count()
    finally:
        db.close()

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "alpha": hybrid_engine.alpha,
        "simulator_running": simulator.is_running,
        "interval_seconds": simulator.interval_seconds,
        "unacknowledged_alerts": unack_count,
        "total_alerts": total_alerts,
        "risk_levels": RISK_LEVELS,
        "feature_metadata": FEATURE_METADATA,
        "stations": stations_data,
    }


@app.post("/api/predict")
def predict_hybrid(req: schemas.HybridPredictRequest) -> Dict[str, Any]:
    inputs = req.inputs.model_dump()
    prev_pred = None
    if req.station_id and req.station_id in simulator.stations:
        prev_pred = simulator.stations[req.station_id].last_prediction

    res = hybrid_engine.predict(inputs=inputs, alpha=req.alpha, previous_prediction=prev_pred)

    db = SessionLocal()
    try:
        db.add(
            PredictionLogRecord(
                source=req.source,
                station_id=req.station_id,
                alpha_used=res["alpha"],
                ann_risk=res["ann_risk"],
                fuzzy_risk=res["fuzzy_risk"],
                hybrid_risk=res["hybrid_risk"],
                risk_level=res["risk_level"],
                inputs_json=json.dumps(inputs),
                explanation_summary=res["explanation"]["narrative"],
            )
        )
        db.commit()
    finally:
        db.close()

    return res


@app.post("/api/predict/scenarios")
def compare_scenarios(req: schemas.ScenarioCompareRequest) -> Dict[str, Any]:
    """Compare Normal, Heavy Rainfall, and Extreme Rainfall scenarios at a given slope angle."""
    alpha = req.alpha if req.alpha is not None else hybrid_engine.alpha
    scenarios = {
        "Normal Rainfall": {
            "rainfall_intensity": 8.0,
            "cumulative_rainfall": 35.0,
            "soil_moisture": 36.0,
            "ground_vibration": 0.5,
            "slope_angle": req.slope_angle,
            "soil_saturation": 38.0,
            "temperature": 22.0,
            "pore_water_pressure": 20.0,
        },
        "Heavy Rainfall": {
            "rainfall_intensity": 64.0,
            "cumulative_rainfall": 195.0,
            "soil_moisture": 75.0,
            "ground_vibration": 2.4,
            "slope_angle": req.slope_angle,
            "soil_saturation": 78.0,
            "temperature": 17.0,
            "pore_water_pressure": 68.0,
        },
        "Extreme Rainfall": {
            "rainfall_intensity": 118.0,
            "cumulative_rainfall": 380.0,
            "soil_moisture": 93.0,
            "ground_vibration": 6.5,
            "slope_angle": req.slope_angle,
            "soil_saturation": 96.0,
            "temperature": 14.5,
            "pore_water_pressure": 102.0,
        },
    }
    output = []
    for name, inp in scenarios.items():
        pred = hybrid_engine.predict(inputs=inp, alpha=alpha)
        output.append({"scenario": name, "inputs": inp, "prediction": pred})
    return {"alpha": alpha, "slope_angle": req.slope_angle, "scenarios": output}


@app.get("/api/fuzzy/definitions")
def get_fuzzy_definitions() -> Dict[str, Any]:
    return fuzzy_engine.get_membership_definitions()


@app.post("/api/fuzzy/infer")
def run_fuzzy_only(payload: schemas.SensorInputPayload) -> Dict[str, Any]:
    return fuzzy_engine.infer(payload.model_dump())


@app.get("/api/ann/insights")
def get_ann_insights() -> Dict[str, Any]:
    if not ann_engine.report:
        raise HTTPException(status_code=503, detail="ANN report not initialized yet.")
    return {
        **ann_engine.report,
        "alpha_current": hybrid_engine.alpha,
        "alpha_default_demo": DEFAULT_ALPHA,
        "alpha_validation_sweep": hybrid_engine.alpha_benchmark,
        "experimental_evaluation": experimental_eval,
    }


@app.get("/api/evaluation")
def get_experimental_evaluation() -> Dict[str, Any]:
    if not experimental_eval:
        raise HTTPException(status_code=503, detail="Experimental evaluation not initialized yet.")
    return experimental_eval


@app.post("/api/config")
def update_config(req: schemas.ConfigUpdateRequest) -> Dict[str, Any]:
    if req.alpha is not None:
        hybrid_engine.set_alpha(req.alpha)
    if req.interval_seconds is not None:
        simulator.interval_seconds = float(req.interval_seconds)
    return {
        "alpha": hybrid_engine.alpha,
        "interval_seconds": simulator.interval_seconds,
    }


@app.post("/api/monitoring/control")
def control_monitoring(req: schemas.MonitoringControlRequest) -> Dict[str, Any]:
    if req.interval_seconds is not None:
        simulator.interval_seconds = float(req.interval_seconds)
    if req.action == "start":
        simulator.is_running = True
        return {"is_running": True, "interval_seconds": simulator.interval_seconds}
    if req.action == "pause":
        simulator.is_running = False
        return {"is_running": False, "interval_seconds": simulator.interval_seconds}
    if req.action == "step":
        return step_all_stations()
    raise HTTPException(status_code=400, detail="Invalid action")


@app.post("/api/monitoring/fault")
def simulate_fault(req: schemas.FaultSimulationRequest) -> Dict[str, Any]:
    try:
        st = simulator.set_fault(req.station_id, req.fault_mode)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    snap = _persist_station_step(req.station_id)
    return {"station": st.metadata(), "latest_snapshot": snap}


@app.post("/api/monitoring/regime")
def set_station_regime(req: schemas.StationRegimeRequest) -> Dict[str, Any]:
    try:
        st = simulator.set_regime(req.station_id, req.regime)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    snap = _persist_station_step(req.station_id)
    return {"station": st.metadata(), "latest_snapshot": snap}


@app.post("/api/iot/ingest")
def ingest_hardware_telemetry(payload: schemas.ESP32IngestPayload) -> Dict[str, Any]:
    """Hardware-ready ingestion endpoint for future ESP32/Arduino/MQTT bridges."""
    if payload.station_id not in simulator.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id {payload.station_id}")
    st = simulator.stations[payload.station_id]
    raw = payload.telemetry.model_dump()
    inspected = simulator.inspect_telemetry(st, raw, is_simulated=False)
    pred = hybrid_engine.predict(inputs=raw, previous_prediction=st.last_prediction)
    st.last_prediction = pred
    return {
        "device_id": payload.device_id,
        "firmware_version": payload.firmware_version,
        "rssi_dbm": payload.rssi_dbm,
        "battery_pct": payload.battery_pct,
        "telemetry": inspected,
        "prediction": pred,
    }


@app.get("/api/alerts")
def get_alerts(
    level: Optional[str] = Query(default=None),
    acknowledged: Optional[bool] = Query(default=None),
    limit: int = Query(default=80, ge=1, le=300),
) -> Dict[str, Any]:
    db = SessionLocal()
    try:
        q = db.query(AlertRecord)
        if level:
            q = q.filter(AlertRecord.risk_level == level.upper())
        if acknowledged is not None:
            q = q.filter(AlertRecord.acknowledged.is_(acknowledged))
        rows = q.order_by(AlertRecord.id.desc()).limit(limit).all()
        return {
            "alerts": [
                {
                    "id": r.id,
                    "station_id": r.station_id,
                    "station_name": r.station_name,
                    "timestamp": r.timestamp.isoformat() if r.timestamp else None,
                    "risk_level": r.risk_level,
                    "severity": r.severity,
                    "hybrid_risk": r.hybrid_risk,
                    "ann_risk": r.ann_risk,
                    "fuzzy_risk": r.fuzzy_risk,
                    "warning_message": r.warning_message,
                    "recommended_action": r.recommended_action,
                    "acknowledged": r.acknowledged,
                    "acknowledged_at": r.acknowledged_at.isoformat() if r.acknowledged_at else None,
                    "acknowledged_by": r.acknowledged_by,
                    "is_simulated": r.is_simulated,
                }
                for r in rows
            ]
        }
    finally:
        db.close()


@app.post("/api/alerts/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int, req: schemas.AlertAckRequest) -> Dict[str, Any]:
    db = SessionLocal()
    try:
        alert = db.query(AlertRecord).filter(AlertRecord.id == alert_id).first()
        if not alert:
            raise HTTPException(status_code=404, detail="Alert not found")
        alert.acknowledged = True
        alert.acknowledged_at = datetime.now(timezone.utc)
        alert.acknowledged_by = req.acknowledged_by
        db.commit()
        return {"id": alert.id, "acknowledged": True, "acknowledged_by": alert.acknowledged_by}
    finally:
        db.close()


@app.get("/api/history")
def get_historical_readings(
    station_id: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    limit: int = Query(default=150, ge=1, le=500),
) -> Dict[str, Any]:
    db = SessionLocal()
    try:
        q = db.query(SensorReadingRecord)
        if station_id and station_id != "ALL":
            q = q.filter(SensorReadingRecord.station_id == station_id)
        if risk_level and risk_level != "ALL":
            q = q.filter(SensorReadingRecord.risk_level == risk_level.upper())
        rows = q.order_by(SensorReadingRecord.id.desc()).limit(limit).all()
        rows_chrono = list(reversed(rows))
        return {
            "count": len(rows_chrono),
            "readings": [
                {
                    "id": r.id,
                    "station_id": r.station_id,
                    "station_name": r.station_name,
                    "timestamp": r.timestamp.isoformat() if r.timestamp else None,
                    "is_simulated": r.is_simulated,
                    "rainfall_intensity": r.rainfall_intensity,
                    "cumulative_rainfall": r.cumulative_rainfall,
                    "soil_moisture": r.soil_moisture,
                    "ground_vibration": r.ground_vibration,
                    "slope_angle": r.slope_angle,
                    "soil_saturation": r.soil_saturation,
                    "temperature": r.temperature,
                    "pore_water_pressure": r.pore_water_pressure,
                    "ann_risk": r.ann_risk,
                    "fuzzy_risk": r.fuzzy_risk,
                    "hybrid_risk": r.hybrid_risk,
                    "alpha_used": r.alpha_used,
                    "risk_level": r.risk_level,
                    "confidence": r.confidence,
                    "sensor_status": r.sensor_status,
                }
                for r in rows_chrono
            ],
        }
    finally:
        db.close()


@app.get("/api/history/export.csv")
def export_history_csv(station_id: Optional[str] = Query(default=None)) -> StreamingResponse:
    db = SessionLocal()
    try:
        q = db.query(SensorReadingRecord)
        if station_id and station_id != "ALL":
            q = q.filter(SensorReadingRecord.station_id == station_id)
        rows = q.order_by(SensorReadingRecord.id.desc()).limit(500).all()

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "id", "timestamp", "station_id", "station_name", "is_simulated",
            *FEATURE_COLUMNS, "ann_risk", "fuzzy_risk", "hybrid_risk", "alpha_used",
            "risk_level", "confidence", "sensor_status",
        ])
        for r in reversed(rows):
            writer.writerow([
                r.id,
                r.timestamp.isoformat() if r.timestamp else "",
                r.station_id,
                r.station_name,
                r.is_simulated,
                r.rainfall_intensity,
                r.cumulative_rainfall,
                r.soil_moisture,
                r.ground_vibration,
                r.slope_angle,
                r.soil_saturation,
                r.temperature,
                r.pore_water_pressure,
                r.ann_risk,
                r.fuzzy_risk,
                r.hybrid_risk,
                r.alpha_used,
                r.risk_level,
                r.confidence,
                r.sensor_status,
            ])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=landguard_sensor_history.csv"},
        )
    finally:
        db.close()


@app.get("/api/dataset/summary")
def get_dataset_summary(
    limit: int = Query(default=60, ge=10, le=200),
    offset: int = Query(default=0, ge=0),
    label_filter: Optional[int] = Query(default=None),
) -> Dict[str, Any]:
    if dataset_df is None or dataset_meta is None:
        raise HTTPException(status_code=503, detail="Dataset not loaded.")
    df_view = dataset_df
    if label_filter in (0, 1):
        df_view = df_view[df_view["landslide_event"] == label_filter]
    total_filtered = int(len(df_view))
    sample_df = df_view.iloc[offset : offset + limit]
    records = json.loads(sample_df.to_json(orient="records"))

    summary_stats = {}
    for col in FEATURE_COLUMNS:
        s = dataset_df[col].dropna()
        summary_stats[col] = {
            "label": FEATURE_METADATA[col]["label"],
            "unit": FEATURE_METADATA[col]["unit"],
            "mean": round(float(s.mean()), 2),
            "std": round(float(s.std()), 2),
            "min": round(float(s.min()), 2),
            "median": round(float(s.median()), 2),
            "max": round(float(s.max()), 2),
            "missing_pct": round(float(dataset_df[col].isna().mean() * 100), 2),
        }

    return {
        "metadata": dataset_meta.to_dict(),
        "feature_statistics": summary_stats,
        "total_filtered": total_filtered,
        "rows": records,
    }


@app.websocket("/ws/live")
async def websocket_live(ws: WebSocket) -> None:
    await ws_manager.connect(ws)
    try:
        # Send immediate initial state on connect
        await ws.send_json(get_overview())
        while True:
            # Keep connection open; ignore pings or process simple ping
            msg = await ws.receive_text()
            if msg == "ping":
                await ws.send_json({"type": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)
    except Exception:
        ws_manager.disconnect(ws)


FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
