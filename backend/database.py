"""SQLAlchemy database models and SQLite/PostgreSQL session management."""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import declarative_base, sessionmaker
from config import DATABASE_URL

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SensorReadingRecord(Base):
    __tablename__ = "sensor_readings"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(String(64), index=True, nullable=False)
    station_name = Column(String(128), nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utc_now, index=True)
    is_simulated = Column(Boolean, default=True, nullable=False)

    rainfall_intensity = Column(Float, nullable=True)
    cumulative_rainfall = Column(Float, nullable=True)
    soil_moisture = Column(Float, nullable=True)
    ground_vibration = Column(Float, nullable=True)
    slope_angle = Column(Float, nullable=True)
    soil_saturation = Column(Float, nullable=True)
    temperature = Column(Float, nullable=True)
    pore_water_pressure = Column(Float, nullable=True)

    ann_risk = Column(Float, nullable=False)
    fuzzy_risk = Column(Float, nullable=False)
    hybrid_risk = Column(Float, nullable=False)
    alpha_used = Column(Float, nullable=False)
    risk_level = Column(String(16), nullable=False)
    confidence = Column(Float, nullable=False)

    sensor_status = Column(String(32), default="NOMINAL", nullable=False)
    anomalies_json = Column(Text, default="[]", nullable=False)
    missing_fields_json = Column(Text, default="[]", nullable=False)


class AlertRecord(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(String(64), index=True, nullable=False)
    station_name = Column(String(128), nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utc_now, index=True)
    risk_level = Column(String(16), nullable=False)
    severity = Column(String(32), nullable=False)
    hybrid_risk = Column(Float, nullable=False)
    ann_risk = Column(Float, nullable=False)
    fuzzy_risk = Column(Float, nullable=False)
    warning_message = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)
    acknowledged = Column(Boolean, default=False, nullable=False)
    acknowledged_at = Column(DateTime(timezone=True), nullable=True)
    acknowledged_by = Column(String(64), nullable=True)
    is_simulated = Column(Boolean, default=True, nullable=False)


class PredictionLogRecord(Base):
    __tablename__ = "prediction_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), default=utc_now, index=True)
    source = Column(String(32), nullable=False)  # "simulation", "manual_whatif", "scenario"
    station_id = Column(String(64), nullable=True)
    alpha_used = Column(Float, nullable=False)
    ann_risk = Column(Float, nullable=False)
    fuzzy_risk = Column(Float, nullable=False)
    hybrid_risk = Column(Float, nullable=False)
    risk_level = Column(String(16), nullable=False)
    inputs_json = Column(Text, nullable=False)
    explanation_summary = Column(Text, nullable=False)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
