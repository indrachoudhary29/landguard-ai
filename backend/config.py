"""Configuration settings and domain constants for LANDGUARD AI."""

from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'landguard.db').as_posix()}")

# Initial demonstration fusion weight: Final Risk = alpha * ANN_Risk + (1 - alpha) * Fuzzy_Risk
# Note: 0.60 is an initial demonstration default, configurable and benchmarked against validation data.
DEFAULT_ALPHA = float(os.getenv("DEFAULT_ALPHA", "0.60"))

DEFAULT_SENSOR_INTERVAL = float(os.getenv("SENSOR_INTERVAL_SECONDS", "3.0"))

FEATURE_COLUMNS = [
    "rainfall_intensity",   # mm/hr (0 - 150)
    "cumulative_rainfall",  # mm over 72h (0 - 500)
    "soil_moisture",        # % volumetric water content (5 - 100)
    "ground_vibration",     # mm/s peak particle velocity / normalized index (0 - 15)
    "slope_angle",          # degrees (2 - 65)
    "soil_saturation",      # % effective saturation ratio (5 - 100)
    "temperature",          # Celsius (-5 - 45)
    "pore_water_pressure",  # kPa (0 - 120)
]

FEATURE_METADATA = {
    "rainfall_intensity": {"label": "Rainfall Intensity", "unit": "mm/hr", "min": 0.0, "max": 150.0},
    "cumulative_rainfall": {"label": "Cumulative Rainfall (72h)", "unit": "mm", "min": 0.0, "max": 500.0},
    "soil_moisture": {"label": "Soil Moisture", "unit": "%", "min": 5.0, "max": 100.0},
    "ground_vibration": {"label": "Ground Vibration", "unit": "mm/s", "min": 0.0, "max": 15.0},
    "slope_angle": {"label": "Slope Angle", "unit": "deg", "min": 2.0, "max": 65.0},
    "soil_saturation": {"label": "Soil Saturation", "unit": "%", "min": 5.0, "max": 100.0},
    "temperature": {"label": "Ambient Temperature", "unit": "°C", "min": -5.0, "max": 45.0},
    "pore_water_pressure": {"label": "Pore Water Pressure", "unit": "kPa", "min": 0.0, "max": 120.0},
}

RISK_LEVELS = [
    {
        "level": "GREEN",
        "label": "LOW RISK",
        "min_score": 0.0,
        "max_score": 29.99,
        "color": "#10b981",
        "description": "Hydrological and geotechnical parameters remain within stable baseline thresholds.",
        "precautions": [
            "Maintain routine telemetry checks and periodic visual slope inspection.",
            "Keep drainage channels clear of debris prior to forecasted rainfall.",
        ],
        "warning_message": "ADVISORY (PROTOTYPE): Terrain conditions stable. Routine monitoring active.",
        "admin_response": "Standard operations; log baseline telemetry and verify sensor calibration schedule.",
    },
    {
        "level": "YELLOW",
        "label": "MODERATE RISK",
        "min_score": 30.0,
        "max_score": 54.99,
        "color": "#f59e0b",
        "description": "Elevated rainfall or soil saturation detected; shear strength reduction possible on steeper slopes.",
        "precautions": [
            "Increase telemetry sampling frequency and inspect surface runoff/culverts.",
            "Advise local field personnel to avoid unstable cut-slopes during rainfall.",
        ],
        "warning_message": "WATCH (PROTOTYPE): Moderate landslide susceptibility detected. Enhanced vigilance advised.",
        "admin_response": "Notify geotechnical duty officer; prepare local road maintenance and drainage teams.",
    },
    {
        "level": "ORANGE",
        "label": "HIGH RISK",
        "min_score": 55.0,
        "max_score": 77.99,
        "color": "#f97316",
        "description": "High pore water pressure and saturated soil profile indicate significant slope instability potential.",
        "precautions": [
            "Restrict non-essential traffic along vulnerable hillside corridors.",
            "Stage emergency response equipment and establish continuous watch protocols.",
            "Prepare residents in downslope hazard zones for potential evacuation.",
        ],
        "warning_message": "WARNING (PROTOTYPE): High landslide risk! Restrict vulnerable slope access and standby for evacuation.",
        "admin_response": "Activate municipal disaster cell; deploy field inspection teams and issue public pre-evacuation notice.",
    },
    {
        "level": "RED",
        "label": "CRITICAL RISK",
        "min_score": 78.0,
        "max_score": 100.0,
        "color": "#ef4444",
        "description": "Critical convergence of extreme hydrological loading, pore pressure, and ground micro-vibration.",
        "precautions": [
            "Initiate immediate evacuation of downslope structures and close arterial slope roads.",
            "Move emergency staging units outside the predicted runout zone.",
            "Monitor continuous vibration and piezometer telemetry for failure onset.",
        ],
        "warning_message": "CRITICAL ALERT (PROTOTYPE): Imminent slope failure conditions simulated/detected. Immediate protective action recommended.",
        "admin_response": "Trigger emergency operations center protocol, enforce corridor closure, and coordinate rapid evacuation.",
    },
]
