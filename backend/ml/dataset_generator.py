"""Physics-informed synthetic landslide demonstration dataset generator.

IMPORTANT TRANSPARENCY NOTE:
This module generates a clearly labeled SYNTHETIC DEMONSTRATION DATASET modeled on
infinite-slope geotechnical and hydrological mechanics (pore water pressure reducing
effective stress, rainfall infiltration, slope inclination, and dynamic ground vibration).
It is NOT empirical field-survey data and must not be presented as real-world validation.
Spatial cluster IDs and storm-event group IDs are generated so downstream splitting
prevents spatial/temporal data leakage across train, validation, and test partitions.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Any
import numpy as np
import pandas as pd

from config import ARTIFACTS_DIR, FEATURE_COLUMNS


@dataclass
class DatasetMetadata:
    name: str
    is_synthetic: bool
    n_samples: int
    n_clusters: int
    n_events: int
    positive_rate: float
    missing_rates: Dict[str, float]
    description: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "is_synthetic": self.is_synthetic,
            "n_samples": self.n_samples,
            "n_clusters": self.n_clusters,
            "n_events": self.n_events,
            "positive_rate": round(self.positive_rate, 4),
            "missing_rates": self.missing_rates,
            "description": self.description,
        }


def generate_synthetic_landslide_dataset(
    n_samples: int = 3600,
    seed: int = 42,
    save_path: Path | None = None,
) -> tuple[pd.DataFrame, DatasetMetadata]:
    """Generate a grouped synthetic landslide susceptibility & triggering dataset."""
    rng = np.random.default_rng(seed)

    # 18 distinct terrain clusters (to enforce spatial group splitting)
    n_clusters = 18
    cluster_ids = np.repeat(np.arange(n_clusters), n_samples // n_clusters)
    if len(cluster_ids) < n_samples:
        cluster_ids = np.concatenate([cluster_ids, rng.integers(0, n_clusters, size=n_samples - len(cluster_ids))])
    rng.shuffle(cluster_ids)

    # Cluster-level static geomorphology (slope baseline and permeability factor)
    cluster_base_slope = rng.uniform(10.0, 48.0, size=n_clusters)
    cluster_permeability = rng.uniform(0.65, 1.35, size=n_clusters)

    # 60 independent weather/storm episodes mapped cleanly within clusters (unique group_id per cluster-episode)
    episode_local = rng.integers(0, 4, size=n_samples)
    group_id = [f"CLU-{c:02d}-EP-{e}" for c, e in zip(cluster_ids, episode_local)]

    # Generate correlated hydrological & geotechnical variables
    # Storm severity regime: calm (50%), moderate (30%), severe (14%), extreme (6%)
    regime = rng.choice([0, 1, 2, 3], size=n_samples, p=[0.50, 0.30, 0.14, 0.06])

    rainfall_intensity = np.where(
        regime == 0, rng.gamma(1.6, 3.5, n_samples),
        np.where(
            regime == 1, rng.gamma(3.2, 7.5, n_samples),
            np.where(regime == 2, rng.gamma(4.5, 13.0, n_samples), rng.gamma(6.0, 17.5, n_samples))
        ),
    )
    rainfall_intensity = np.clip(rainfall_intensity, 0.0, 145.0)

    cumulative_rainfall = (
        rainfall_intensity * rng.uniform(2.1, 3.4, n_samples)
        + rng.normal(18.0, 14.0, n_samples)
        + regime * 32.0
    )
    cumulative_rainfall = np.clip(cumulative_rainfall, 0.0, 490.0)

    slope_angle = cluster_base_slope[cluster_ids] + rng.normal(0.0, 3.8, n_samples)
    slope_angle = np.clip(slope_angle, 3.0, 62.0)

    perm = cluster_permeability[cluster_ids]
    soil_moisture = (
        18.0
        + 0.14 * cumulative_rainfall * perm
        + 0.22 * rainfall_intensity
        + rng.normal(0.0, 5.5, n_samples)
    )
    soil_moisture = np.clip(soil_moisture, 7.0, 99.0)

    soil_saturation = (
        0.92 * soil_moisture
        + 0.06 * cumulative_rainfall * 0.25
        + rng.normal(0.0, 4.0, n_samples)
    )
    soil_saturation = np.clip(soil_saturation, 8.0, 100.0)

    # Pore water pressure rises nonlinearly once soil approaches saturation
    pore_water_pressure = (
        0.35 * soil_saturation
        + 0.0048 * np.maximum(soil_saturation - 55.0, 0.0) ** 2
        + 0.28 * rainfall_intensity
        + rng.normal(0.0, 5.0, n_samples)
    )
    pore_water_pressure = np.clip(pore_water_pressure, 1.0, 118.0)

    # Ground vibration: background ambient noise + occasional tremor/vehicle/micro-slip spikes
    base_vib = rng.exponential(0.65, n_samples)
    spike_mask = rng.random(n_samples) < (0.04 + 0.06 * (regime >= 2))
    ground_vibration = base_vib + spike_mask * rng.uniform(2.5, 9.5, n_samples)
    ground_vibration = np.clip(ground_vibration, 0.05, 14.8)

    temperature = 24.0 - 0.14 * slope_angle - 0.03 * rainfall_intensity + rng.normal(0.0, 4.2, n_samples)
    temperature = np.clip(temperature, -2.0, 42.0)

    # Latent geotechnical instability score (nonlinear interaction model)
    slope_rad = np.deg2rad(slope_angle)
    destabilizing_index = (
        0.032 * rainfall_intensity
        + 0.0085 * cumulative_rainfall
        + 0.036 * np.maximum(soil_moisture - 45.0, 0.0)
        + 0.048 * pore_water_pressure
        + 3.10 * np.sin(slope_rad)
        + 0.26 * ground_vibration
        + 0.00055 * rainfall_intensity * soil_saturation
        + 0.00042 * pore_water_pressure * slope_angle
        - 0.015 * temperature
        - 5.15
    )

    # Add realistic aleatoric geological heterogeneity noise
    latent_logit = destabilizing_index + rng.normal(0.0, 0.65, n_samples)
    true_prob = 1.0 / (1.0 + np.exp(-latent_logit))
    landslide_event = (rng.random(n_samples) < true_prob).astype(int)

    df = pd.DataFrame(
        {
            "cluster_id": cluster_ids,
            "group_id": group_id,
            "rainfall_intensity": np.round(rainfall_intensity, 2),
            "cumulative_rainfall": np.round(cumulative_rainfall, 2),
            "soil_moisture": np.round(soil_moisture, 2),
            "ground_vibration": np.round(ground_vibration, 3),
            "slope_angle": np.round(slope_angle, 2),
            "soil_saturation": np.round(soil_saturation, 2),
            "temperature": np.round(temperature, 2),
            "pore_water_pressure": np.round(pore_water_pressure, 2),
            "landslide_event": landslide_event,
            "is_synthetic": True,
        }
    )

    # Inject realistic missingness (e.g. piezometer maintenance, telemetry packet drop)
    missing_specs = {
        "pore_water_pressure": 0.06,
        "temperature": 0.03,
        "ground_vibration": 0.02,
        "soil_saturation": 0.02,
    }
    for col, rate in missing_specs.items():
        mask = rng.random(n_samples) < rate
        df.loc[mask, col] = np.nan

    missing_rates = {
        col: round(float(df[col].isna().mean()), 4) for col in FEATURE_COLUMNS
    }

    metadata = DatasetMetadata(
        name="LandGuard Physics-Informed Synthetic Landslide Dataset (v1.0)",
        is_synthetic=True,
        n_samples=int(len(df)),
        n_clusters=int(df["cluster_id"].nunique()),
        n_events=int(df["group_id"].nunique()),
        positive_rate=float(df["landslide_event"].mean()),
        missing_rates=missing_rates,
        description=(
            "Clearly labeled synthetic demonstration dataset modeling coupled rainfall infiltration, "
            "pore water pressure buildup, slope geometry, and ground vibration with injected sensor missingness "
            "and spatial cluster identifiers for leakage-free validation."
        ),
    )

    if save_path is not None:
        save_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(save_path, index=False)

    return df, metadata


def load_or_create_dataset(csv_path: Path | None = None) -> tuple[pd.DataFrame, DatasetMetadata]:
    """Load saved dataset or generate a fresh synthetic demonstration dataset."""
    target = csv_path or (ARTIFACTS_DIR / "landslide_dataset.csv")
    if target.exists():
        df = pd.read_csv(target)
        missing_rates = {col: round(float(df[col].isna().mean()), 4) for col in FEATURE_COLUMNS}
        metadata = DatasetMetadata(
            name="LandGuard Physics-Informed Synthetic Landslide Dataset (v1.0)",
            is_synthetic=bool(df.get("is_synthetic", pd.Series([True])).iloc[0]),
            n_samples=int(len(df)),
            n_clusters=int(df["cluster_id"].nunique()) if "cluster_id" in df.columns else 1,
            n_events=int(df["group_id"].nunique()) if "group_id" in df.columns else int(len(df)),
            positive_rate=float(df["landslide_event"].mean()),
            missing_rates=missing_rates,
            description=(
                "Clearly labeled synthetic demonstration dataset modeling coupled rainfall infiltration, "
                "pore water pressure buildup, slope geometry, and ground vibration with injected sensor missingness "
                "and spatial cluster identifiers for leakage-free validation."
            ),
        )
        return df, metadata
    return generate_synthetic_landslide_dataset(save_path=target)
