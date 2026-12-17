"""Pydantic API schemas for LANDGUARD AI."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SensorInputPayload(BaseModel):
    rainfall_intensity: Optional[float] = Field(default=25.0, ge=0.0, le=200.0)
    cumulative_rainfall: Optional[float] = Field(default=85.0, ge=0.0, le=600.0)
    soil_moisture: Optional[float] = Field(default=52.0, ge=0.0, le=100.0)
    ground_vibration: Optional[float] = Field(default=1.4, ge=0.0, le=25.0)
    slope_angle: Optional[float] = Field(default=32.0, ge=0.0, le=75.0)
    soil_saturation: Optional[float] = Field(default=55.0, ge=0.0, le=100.0)
    temperature: Optional[float] = Field(default=18.5, ge=-20.0, le=55.0)
    pore_water_pressure: Optional[float] = Field(default=38.0, ge=0.0, le=150.0)


class HybridPredictRequest(BaseModel):
    inputs: SensorInputPayload
    alpha: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    station_id: Optional[str] = None
    source: str = "manual_whatif"


class ScenarioCompareRequest(BaseModel):
    slope_angle: float = Field(default=36.0, ge=2.0, le=65.0)
    alpha: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class ConfigUpdateRequest(BaseModel):
    alpha: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    interval_seconds: Optional[float] = Field(default=None, ge=1.0, le=30.0)


class MonitoringControlRequest(BaseModel):
    action: str = Field(..., pattern="^(start|pause|step)$")
    interval_seconds: Optional[float] = Field(default=None, ge=1.0, le=30.0)


class FaultSimulationRequest(BaseModel):
    station_id: str
    fault_mode: str = Field(
        ...,
        pattern="^(none|missing_pore_pressure|missing_moisture|vibration_spike|rain_sensor_stuck|packet_dropout)$",
    )


class StationRegimeRequest(BaseModel):
    station_id: str
    regime: str = Field(..., pattern="^(normal|moderate|heavy_rain|extreme_storm)$")


class AlertAckRequest(BaseModel):
    acknowledged_by: str = "Operator"


class ESP32IngestPayload(BaseModel):
    """Future physical IoT / ESP32 / MQTT bridge payload schema."""
    device_id: str
    station_id: str
    firmware_version: Optional[str] = "esp32-v1"
    telemetry: SensorInputPayload
    rssi_dbm: Optional[int] = -68
    battery_pct: Optional[float] = 92.0
