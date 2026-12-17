# LANDGUARD AI — Hybrid Neuro-Fuzzy Landslide Early Warning & Decision Support System

> **Academic Prototype Disclaimer**: LANDGUARD AI is a university-level soft computing research and decision-support prototype. Simulated telemetry, illustrative geographic coordinates, and synthetic benchmark datasets are explicitly labeled. It is **not** an officially certified emergency warning service.

## Overview

LANDGUARD AI combines two complementary soft-computing paradigms into an explainable end-to-end early warning platform:

1. **Data-Driven Artificial Neural Network (PyTorch MLP)**: Learns nonlinear interactions across 8 hydrological and geotechnical parameters, estimates epistemic uncertainty via Monte Carlo Dropout, and computes exact input-gradient sensitivities via PyTorch autograd.
2. **Mamdani Fuzzy Logic Inference Engine**: Encodes interpretable geotechnical expert rules using trapezoidal and triangular membership functions, `min`-conjunction rule firing, `max`-aggregation, and **centroid (Center of Gravity) defuzzification**.
3. **Configurable Hybrid Fusion**:
   $$\text{Final Risk} = \alpha \cdot \text{ANN\_Risk} + (1 - \alpha) \cdot \text{Fuzzy\_Risk}$$
   Default demonstration setting $\alpha = 0.60$ is configurable in the UI and empirically swept across $\alpha \in [0.0, 1.0]$ on held-out spatial terrain clusters.
4. **Simulated IoT Telemetry & Hardware Extensibility**: 5 illustrative monitoring stations with live WebSocket streaming, configurable intervals, start/pause, fault injection, missing-data imputation, anomaly detection, CSV export, and a hardware-ready `POST /api/iot/ingest` contract for ESP32/Arduino/MQTT gateways.

## Project Structure

```
landguard-ai/
├── backend/
│   ├── main.py                  # FastAPI REST + WebSocket server
│   ├── config.py                # Domain constants, risk tiers, paths
│   ├── database.py              # SQLAlchemy SQLite/PostgreSQL models
│   ├── schemas.py               # Pydantic API schemas
│   ├── requirements.txt
│   ├── ml/
│   │   ├── dataset_generator.py # Physics-informed synthetic dataset w/ spatial clusters
│   │   ├── ann_engine.py        # PyTorch MLP, group split, MC Dropout, Autograd XAI
│   │   └── train_pipeline.py    # Training & artifact export script
│   ├── fuzzy/
│   │   └── mamdani_engine.py    # Mamdani FIS + 27 rules + centroid defuzzification
│   ├── hybrid/
│   │   ├── fusion_engine.py     # Alpha fusion + validation sweep + risk classification
│   │   └── explainability.py    # Deterministic natural-language XAI generator
│   ├── iot/
│   │   └── sensor_simulator.py  # 5-station simulator + fault/anomaly detection
│   └── tests/
│       └── test_landguard.py    # Automated ML, fuzzy, hybrid, and API test suite
├── frontend/                    # React + TypeScript + Tailwind + Recharts + Leaflet
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── DATASET_DOCUMENTATION.md
│   ├── MODEL_TRAINING.md
│   └── METHODOLOGY.md
├── .env.example
└── README.md
```

## Setup & Execution

### One-Command Startup (Recommended)
Run `start_landguard.bat` (or `.\start_landguard.ps1`) from the repository root to serve both the FastAPI backend and the built React command center at `http://127.0.0.1:8000`.

### 1. Backend Setup & Model Training
```bash
cd backend
pip install -r requirements.txt
python ml/train_pipeline.py
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
FastAPI interactive Swagger docs are available at `http://localhost:8000/docs`.

### 2. Frontend Setup & Launch (Dev Mode)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` and `/ws/*` to `http://127.0.0.1:8000`.

### 3. Academic Deliverables
- [LANDGUARD_AI_MCA_Project_Report.docx](docs/LANDGUARD_AI_MCA_Project_Report.docx) & [LANDGUARD_AI_MCA_Project_Report.pdf](docs/LANDGUARD_AI_MCA_Project_Report.pdf)
- [LANDGUARD_AI_MCA_Presentation.pptx](docs/LANDGUARD_AI_MCA_Presentation.pptx)
- [VIVA_PREPARATION_GUIDE.md](docs/VIVA_PREPARATION_GUIDE.md)

### 4. Running Automated Tests
```bash
cd backend
python -c "import tests.test_landguard as t, tempfile; from pathlib import Path; t.test_fuzzy_engine_extremes_and_centroid(); t.test_iot_simulator_faults(); t.test_risk_classification_tiers(); d=Path(tempfile.mkdtemp()); t.test_ann_leakage_free_split_and_prediction(d); t.test_hybrid_fusion_and_xai(d); t.test_fastapi_endpoints(); print('ALL_BACKEND_TESTS_PASSED')"
```
