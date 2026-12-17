"""Simulated Multi-Station IoT Geotechnical & Hydrological Sensor Network.

All telemetry emitted by this module is explicitly tagged `is_simulated=True` and
uses illustrative geographic coordinates. The pipeline exposes a clean ingestion
contract (`process_telemetry`) so physical ESP32/Arduino/MQTT gateways can feed
identical payloads later without changing downstream ML/Fuzzy/Alert logic.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Deque, Dict, List, Optional
import numpy as np

from config import FEATURE_COLUMNS


@dataclass
class StationState:
    station_id: str
    name: str
    region: str
    latitude: float
    longitude: float
    elevation_m: float
    base_slope: float
    regime: str = "normal"  # normal | moderate | heavy_rain | extreme_storm
    fault_mode: str = "none"  # none | missing_pore_pressure | missing_moisture | vibration_spike | rain_sensor_stuck | packet_dropout
    rainfall_intensity: float = 6.0
    cumulative_rainfall: float = 28.0
    soil_moisture: float = 34.0
    ground_vibration: float = 0.5
    slope_angle: float = 30.0
    soil_saturation: float = 36.0
    temperature: float = 21.0
    pore_water_pressure: float = 18.0
    history: Deque[Dict[str, Any]] = field(default_factory=lambda: deque(maxlen=80))
    last_prediction: Optional[Dict[str, Any]] = None
    step_count: int = 0

    def metadata(self) -> Dict[str, Any]:
        return {
            "station_id": self.station_id,
            "name": self.name,
            "region": self.region,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "elevation_m": self.elevation_m,
            "base_slope": self.base_slope,
            "regime": self.regime,
            "fault_mode": self.fault_mode,
            "is_simulated": True,
            "location_note": "Illustrative simulated monitoring location (not an active field sensor)",
        }


REGIME_TARGETS: Dict[str, Dict[str, float]] = {
    "normal": {"rain": 5.5, "moisture": 34.0, "vib": 0.45, "temp": 22.0},
    "moderate": {"rain": 28.0, "moisture": 58.0, "vib": 1.3, "temp": 19.0},
    "heavy_rain": {"rain": 68.0, "moisture": 78.0, "vib": 2.9, "temp": 16.5},
    "extreme_storm": {"rain": 115.0, "moisture": 93.0, "vib": 6.8, "temp": 14.5},
}


class IoTSensorSimulator:
    """Manages 5 simulated monitoring stations, anomaly detection, and fault injection."""

    def __init__(self, seed: int = 101) -> None:
        self.rng = np.random.default_rng(seed)
        self.is_running: bool = True
        self.interval_seconds: float = 3.0
        self.stations: Dict[str, StationState] = {
            "ST-01": StationState(
                station_id="ST-01",
                name="Ridge Alpha (Munnar Sector)",
                region="Western Ghats Illustrative Zone",
                latitude=10.0889,
                longitude=77.0595,
                elevation_m=1620.0,
                base_slope=35.5,
                regime="moderate",
                rainfall_intensity=26.0,
                cumulative_rainfall=92.0,
                soil_moisture=56.0,
                ground_vibration=1.2,
                slope_angle=35.5,
                soil_saturation=58.0,
                temperature=19.2,
                pore_water_pressure=39.0,
            ),
            "ST-02": StationState(
                station_id="ST-02",
                name="Valley Crest Beta (Joshimath Axis)",
                region="Upper Himalayan Illustrative Zone",
                latitude=30.5506,
                longitude=79.5660,
                elevation_m=1890.0,
                base_slope=43.0,
                regime="heavy_rain",
                rainfall_intensity=62.0,
                cumulative_rainfall=215.0,
                soil_moisture=77.0,
                ground_vibration=2.8,
                slope_angle=43.0,
                soil_saturation=80.0,
                temperature=15.4,
                pore_water_pressure=69.0,
            ),
            "ST-03": StationState(
                station_id="ST-03",
                name="Highway Cut Gamma (Kullu Corridor)",
                region="Himachal Illustrative Zone",
                latitude=32.0600,
                longitude=77.1200,
                elevation_m=1410.0,
                base_slope=38.0,
                regime="normal",
                rainfall_intensity=7.0,
                cumulative_rainfall=32.0,
                soil_moisture=36.0,
                ground_vibration=0.6,
                slope_angle=38.0,
                soil_saturation=38.0,
                temperature=20.8,
                pore_water_pressure=21.0,
            ),
            "ST-04": StationState(
                station_id="ST-04",
                name="Foothill Terrace Delta (Darjeeling)",
                region="Eastern Himalayan Illustrative Zone",
                latitude=27.0410,
                longitude=88.2663,
                elevation_m=2040.0,
                base_slope=30.5,
                regime="normal",
                rainfall_intensity=11.0,
                cumulative_rainfall=48.0,
                soil_moisture=44.0,
                ground_vibration=0.75,
                slope_angle=30.5,
                soil_saturation=46.0,
                temperature=17.5,
                pore_water_pressure=27.0,
            ),
            "ST-05": StationState(
                station_id="ST-05",
                name="Escarpment Epsilon (Mahabaleshwar)",
                region="Sahyadri Illustrative Zone",
                latitude=17.9307,
                longitude=73.6477,
                elevation_m=1350.0,
                base_slope=25.0,
                regime="moderate",
                rainfall_intensity=22.0,
                cumulative_rainfall=78.0,
                soil_moisture=52.0,
                ground_vibration=0.9,
                slope_angle=25.0,
                soil_saturation=54.0,
                temperature=21.6,
                pore_water_pressure=33.0,
            ),
        }

    def set_fault(self, station_id: str, fault_mode: str) -> StationState:
        if station_id not in self.stations:
            raise KeyError(f"Unknown station {station_id}")
        self.stations[station_id].fault_mode = fault_mode
        return self.stations[station_id]

    def set_regime(self, station_id: str, regime: str) -> StationState:
        if station_id not in self.stations:
            raise KeyError(f"Unknown station {station_id}")
        self.stations[station_id].regime = regime
        return self.stations[station_id]

    def step_station(self, station_id: str) -> Dict[str, Any]:
        """Advance physical simulation by one interval and run fault/missing/anomaly checks."""
        st = self.stations[station_id]
        st.step_count += 1
        target = REGIME_TARGETS[st.regime]

        # Smooth autoregressive hydro-geotechnical evolution
        rain_noise = float(self.rng.normal(0.0, 2.2 + 0.05 * target["rain"]))
        st.rainfall_intensity = float(np.clip(0.72 * st.rainfall_intensity + 0.28 * target["rain"] + rain_noise, 0.0, 145.0))

        # Cumulative rainfall builds during rain and slowly drains when dry
        drainage = 1.8 if st.rainfall_intensity < 5.0 else 0.4
        st.cumulative_rainfall = float(np.clip(st.cumulative_rainfall + st.rainfall_intensity * 0.16 - drainage, 0.0, 490.0))

        moisture_target = min(98.0, target["moisture"] + 0.06 * st.cumulative_rainfall)
        st.soil_moisture = float(np.clip(0.80 * st.soil_moisture + 0.20 * moisture_target + self.rng.normal(0.0, 1.2), 6.0, 99.0))
        st.soil_saturation = float(np.clip(0.93 * st.soil_moisture + 0.03 * st.cumulative_rainfall + self.rng.normal(0.0, 0.9), 7.0, 100.0))

        pwp_target = 0.34 * st.soil_saturation + 0.0045 * max(st.soil_saturation - 55.0, 0.0) ** 2 + 0.24 * st.rainfall_intensity
        st.pore_water_pressure = float(np.clip(0.78 * st.pore_water_pressure + 0.22 * pwp_target + self.rng.normal(0.0, 1.4), 1.0, 118.0))

        vib_spike = float(self.rng.uniform(1.5, 4.5)) if (st.regime in ("heavy_rain", "extreme_storm") and self.rng.random() < 0.15) else 0.0
        st.ground_vibration = float(np.clip(0.65 * st.ground_vibration + 0.35 * target["vib"] + vib_spike + abs(self.rng.normal(0.0, 0.25)), 0.05, 14.8))

        st.slope_angle = float(np.clip(st.base_slope + self.rng.normal(0.0, 0.25), 2.0, 64.0))
        st.temperature = float(np.clip(0.85 * st.temperature + 0.15 * target["temp"] + self.rng.normal(0.0, 0.3), -2.0, 42.0))

        raw: Dict[str, Optional[float]] = {
            "rainfall_intensity": round(st.rainfall_intensity, 2),
            "cumulative_rainfall": round(st.cumulative_rainfall, 2),
            "soil_moisture": round(st.soil_moisture, 2),
            "ground_vibration": round(st.ground_vibration, 3),
            "slope_angle": round(st.slope_angle, 2),
            "soil_saturation": round(st.soil_saturation, 2),
            "temperature": round(st.temperature, 2),
            "pore_water_pressure": round(st.pore_water_pressure, 2),
        }

        # Apply simulated sensor fault injections
        if st.fault_mode == "missing_pore_pressure":
            raw["pore_water_pressure"] = None
        elif st.fault_mode == "missing_moisture":
            raw["soil_moisture"] = None
        elif st.fault_mode == "vibration_spike":
            raw["ground_vibration"] = round(float(self.rng.uniform(11.5, 14.7)), 3)
        elif st.fault_mode == "rain_sensor_stuck":
            raw["rainfall_intensity"] = 0.0
        elif st.fault_mode == "packet_dropout":
            raw["pore_water_pressure"] = None
            raw["temperature"] = None
            raw["ground_vibration"] = None

        return self.inspect_telemetry(st, raw, is_simulated=True)

    def inspect_telemetry(
        self, st: StationState, raw: Dict[str, Optional[float]], is_simulated: bool = True
    ) -> Dict[str, Any]:
        """Detect missing fields, abnormal spikes/stuck readings, and per-sensor health status."""
        missing_fields = [col for col in FEATURE_COLUMNS if raw.get(col) is None]
        anomalies: List[Dict[str, Any]] = []
        sensor_health: Dict[str, str] = {}

        prev_entry = st.history[-1]["inputs"] if len(st.history) > 0 else None

        for col in FEATURE_COLUMNS:
            val = raw.get(col)
            if val is None:
                sensor_health[col] = "MISSING"
                anomalies.append({
                    "sensor": col,
                    "type": "MISSING_DATA",
                    "severity": "WARNING",
                    "message": f"{col} telemetry packet missing; imputed fallback will be used.",
                })
                continue

            status = "NOMINAL"
            # Spike check vs previous reading
            if prev_entry is not None and prev_entry.get(col) is not None:
                prev_val = float(prev_entry[col])
                delta = abs(float(val) - prev_val)
                if col == "ground_vibration" and delta > 4.5:
                    status = "ABNORMAL_SPIKE"
                    anomalies.append({
                        "sensor": col,
                        "type": "ABNORMAL_SPIKE",
                        "severity": "CRITICAL",
                        "message": f"Sudden ground vibration jump ({prev_val:.2f} -> {val:.2f} mm/s).",
                    })
                elif col == "rainfall_intensity" and st.fault_mode == "rain_sensor_stuck":
                    status = "FAULT_STUCK"
                    anomalies.append({
                        "sensor": col,
                        "type": "STUCK_ZERO",
                        "severity": "WARNING",
                        "message": "Rain tipping-bucket reading stuck at 0.0 mm/hr during active fault simulation.",
                    })
                elif col == "soil_moisture" and delta > 18.0:
                    status = "ABNORMAL_DRIFT"
                    anomalies.append({
                        "sensor": col,
                        "type": "ABNORMAL_DRIFT",
                        "severity": "WARNING",
                        "message": f"Rapid soil moisture discontinuity ({delta:.1f}%).",
                    })

            if col == "pore_water_pressure" and val > 95.0:
                status = "THRESHOLD_BREACH"
                anomalies.append({
                    "sensor": col,
                    "type": "THRESHOLD_BREACH",
                    "severity": "HIGH",
                    "message": f"Piezometric pressure exceeded 95 kPa ({val:.1f} kPa).",
                })

            sensor_health[col] = status

        if len(missing_fields) >= 3:
            overall_status = "DEGRADED_PACKET_LOSS"
        elif len(missing_fields) > 0 or any(a["type"] in ("FAULT_STUCK", "ABNORMAL_DRIFT") for a in anomalies):
            overall_status = "SENSOR_WARNING"
        elif any(a["type"] in ("ABNORMAL_SPIKE", "THRESHOLD_BREACH") for a in anomalies):
            overall_status = "ANOMALY_ALERT"
        else:
            overall_status = "NOMINAL"

        return {
            "station": st.metadata(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "is_simulated": is_simulated,
            "inputs": raw,
            "missing_fields": missing_fields,
            "anomalies": anomalies,
            "sensor_health": sensor_health,
            "overall_sensor_status": overall_status,
        }
