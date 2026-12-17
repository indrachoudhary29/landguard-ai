# LANDGUARD AI — REST & WebSocket API Documentation

Base URL: `http://localhost:8000` (or `/api` via Vite dev proxy).

## Core Endpoints

- `GET /api/health` — Returns backend status, loaded ANN/Fuzzy state, current $\alpha$, simulator status, and prototype disclaimer.
- `GET /api/overview` — Returns latest telemetry, hybrid predictions, and 25-point rolling trends for all 5 simulated stations, plus alert counts and risk tier definitions.
- `POST /api/predict` — Runs Hybrid Neuro-Fuzzy prediction on custom inputs.
  - Body: `{ "inputs": { ...8 sensor fields... }, "alpha": 0.6, "station_id": null, "source": "manual_whatif" }`
  - Returns: `ann_risk`, `fuzzy_risk`, `hybrid_risk`, `risk_level`, full `ann` (confidence, MC uncertainty, local autograd sensitivity), full `fuzzy` (fuzzified degrees, activated rules, aggregated centroid curve), and `explanation` (XAI narrative, drivers, precautions, delta).
- `POST /api/predict/scenarios` — Compares **Normal Rainfall**, **Heavy Rainfall**, and **Extreme Rainfall** at a specified `slope_angle` and `alpha`.
- `GET /api/fuzzy/definitions` — Returns sampled membership function curves (`rainfall_intensity`, `soil_moisture`, `slope_angle`, `ground_vibration`, `pore_water_pressure`, `risk_score`) and all 27 Mamdani rules.
- `POST /api/fuzzy/infer` — Executes standalone Mamdani inference for interactive rule exploration.
- `GET /api/ann/insights` — Returns ANN architecture, leakage-free validation split summary, confusion matrix, precision/recall/F1/ROC-AUC/PR-AUC/Brier metrics, ROC curve, training history, permutation importance, and $\alpha \in [0, 1]$ validation sweep.
- `POST /api/config` — Updates global `alpha` ($0.0\text{–}1.0$) and/or `interval_seconds` ($1\text{–}30$).
- `POST /api/monitoring/control` — `{ "action": "start" | "pause" | "step" }`.
- `POST /api/monitoring/fault` — Injects simulated faults (`none`, `missing_pore_pressure`, `missing_moisture`, `vibration_spike`, `rain_sensor_stuck`, `packet_dropout`).
- `POST /api/monitoring/regime` — Sets simulated weather regime (`normal`, `moderate`, `heavy_rain`, `extreme_storm`) for a station.
- `POST /api/iot/ingest` — Hardware-ready ingestion endpoint for physical ESP32/Arduino/MQTT bridges.
- `GET /api/alerts` & `POST /api/alerts/{id}/acknowledge` — Alert history filtering and operator acknowledgement.
- `GET /api/history` & `GET /api/history/export.csv` — Persisted telemetry history and CSV download.
- `GET /api/dataset/summary` — Dataset metadata, feature statistics, missingness rates, and filterable sample rows.
- `WS /ws/live` — Real-time WebSocket stream broadcasting multi-station telemetry ticks and newly generated alerts.
