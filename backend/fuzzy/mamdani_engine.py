"""Genuine Mamdani Fuzzy Logic Inference Engine for Landslide Risk Assessment.

Implements:
1. Triangular and Trapezoidal Membership Functions for 5 key geotechnical/hydrological variables:
   - Rainfall Intensity (mm/hr): Low, Moderate, High, Extreme
   - Soil Moisture (%): Dry, Normal, Wet, Saturated
   - Slope Angle (degrees): Gentle, Moderate, Steep, Very Steep
   - Ground Vibration (mm/s): Normal, Elevated, High
   - Pore Water Pressure (kPa): Low, Medium, High, Critical
2. Output Risk Universe (0..100): Low, Moderate, High, Critical
3. Comprehensive 26-rule Mamdani Expert Rule Base
4. Fuzzification -> Min-conjunction Rule Evaluation -> Max Aggregation -> Centroid Defuzzification
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple
import numpy as np


def trapmf(x: np.ndarray | float, a: float, b: float, c: float, d: float) -> np.ndarray | float:
    """Trapezoidal membership function with vertices (a, b, c, d)."""
    x_arr = np.asarray(x, dtype=float)
    left = (x_arr - a) / (b - a) if b > a else np.where(x_arr >= b, 1.0, 0.0)
    right = (d - x_arr) / (d - c) if d > c else np.where(x_arr <= c, 1.0, 0.0)
    res = np.maximum(0.0, np.minimum(np.minimum(left, 1.0), right))
    if np.ndim(x) == 0:
        return float(res)
    return res


def trimf(x: np.ndarray | float, a: float, b: float, c: float) -> np.ndarray | float:
    """Triangular membership function with vertices (a, b, c)."""
    return trapmf(x, a, b, b, c)


@dataclass(frozen=True)
class FuzzyTerm:
    name: str
    shape: str  # "trap" or "tri"
    params: Tuple[float, ...]

    def eval(self, x: np.ndarray | float) -> np.ndarray | float:
        if self.shape == "trap":
            return trapmf(x, *self.params)
        return trimf(x, *self.params)


@dataclass(frozen=True)
class FuzzyVariable:
    key: str
    label: str
    unit: str
    domain: Tuple[float, float]
    terms: Dict[str, FuzzyTerm]

    def fuzzify(self, value: float) -> Dict[str, float]:
        clamped = float(np.clip(value, self.domain[0], self.domain[1]))
        return {term_name: round(float(term.eval(clamped)), 4) for term_name, term in self.terms.items()}

    def sample_curves(self, n_points: int = 81) -> Dict[str, Any]:
        xs = np.linspace(self.domain[0], self.domain[1], n_points)
        series = []
        for x_val in xs:
            pt: Dict[str, float] = {"x": round(float(x_val), 2)}
            for term_name, term in self.terms.items():
                pt[term_name] = round(float(term.eval(x_val)), 4)
            series.append(pt)
        return {
            "key": self.key,
            "label": self.label,
            "unit": self.unit,
            "domain": list(self.domain),
            "terms": list(self.terms.keys()),
            "points": series,
        }


@dataclass(frozen=True)
class FuzzyRule:
    rule_id: str
    antecedents: List[Tuple[str, str]]  # [(variable_key, term_name), ...]
    consequent: str                      # Output risk term
    weight: float
    rationale: str

    def description(self) -> str:
        conds = " AND ".join(f"{var} IS {term}" for var, term in self.antecedents)
        return f"IF {conds} THEN risk IS {self.consequent}"


class MamdaniFuzzyEngine:
    """Complete Mamdani Fuzzy Inference Engine with centroid defuzzification and visual telemetry."""

    def __init__(self) -> None:
        self.variables: Dict[str, FuzzyVariable] = {
            "rainfall_intensity": FuzzyVariable(
                key="rainfall_intensity",
                label="Rainfall Intensity",
                unit="mm/hr",
                domain=(0.0, 150.0),
                terms={
                    "Low": FuzzyTerm("Low", "trap", (0.0, 0.0, 8.0, 22.0)),
                    "Moderate": FuzzyTerm("Moderate", "tri", (12.0, 30.0, 50.0)),
                    "High": FuzzyTerm("High", "tri", (38.0, 65.0, 92.0)),
                    "Extreme": FuzzyTerm("Extreme", "trap", (75.0, 100.0, 150.0, 150.0)),
                },
            ),
            "soil_moisture": FuzzyVariable(
                key="soil_moisture",
                label="Soil Moisture",
                unit="%",
                domain=(0.0, 100.0),
                terms={
                    "Dry": FuzzyTerm("Dry", "trap", (0.0, 0.0, 20.0, 36.0)),
                    "Normal": FuzzyTerm("Normal", "tri", (26.0, 44.0, 62.0)),
                    "Wet": FuzzyTerm("Wet", "tri", (52.0, 70.0, 84.0)),
                    "Saturated": FuzzyTerm("Saturated", "trap", (76.0, 88.0, 100.0, 100.0)),
                },
            ),
            "slope_angle": FuzzyVariable(
                key="slope_angle",
                label="Slope Angle",
                unit="deg",
                domain=(0.0, 65.0),
                terms={
                    "Gentle": FuzzyTerm("Gentle", "trap", (0.0, 0.0, 10.0, 18.0)),
                    "Moderate": FuzzyTerm("Moderate", "tri", (13.0, 23.0, 33.0)),
                    "Steep": FuzzyTerm("Steep", "tri", (27.0, 38.0, 48.0)),
                    "Very Steep": FuzzyTerm("Very Steep", "trap", (42.0, 50.0, 65.0, 65.0)),
                },
            ),
            "ground_vibration": FuzzyVariable(
                key="ground_vibration",
                label="Ground Vibration",
                unit="mm/s",
                domain=(0.0, 15.0),
                terms={
                    "Normal": FuzzyTerm("Normal", "trap", (0.0, 0.0, 1.5, 3.5)),
                    "Elevated": FuzzyTerm("Elevated", "tri", (2.2, 5.2, 8.5)),
                    "High": FuzzyTerm("High", "trap", (6.8, 9.5, 15.0, 15.0)),
                },
            ),
            "pore_water_pressure": FuzzyVariable(
                key="pore_water_pressure",
                label="Pore Water Pressure",
                unit="kPa",
                domain=(0.0, 120.0),
                terms={
                    "Low": FuzzyTerm("Low", "trap", (0.0, 0.0, 18.0, 34.0)),
                    "Medium": FuzzyTerm("Medium", "tri", (24.0, 45.0, 66.0)),
                    "High": FuzzyTerm("High", "tri", (54.0, 76.0, 96.0)),
                    "Critical": FuzzyTerm("Critical", "trap", (84.0, 98.0, 120.0, 120.0)),
                },
            ),
        }

        self.output_var = FuzzyVariable(
            key="risk_score",
            label="Landslide Risk",
            unit="score",
            domain=(0.0, 100.0),
            terms={
                "Low": FuzzyTerm("Low", "trap", (0.0, 0.0, 14.0, 32.0)),
                "Moderate": FuzzyTerm("Moderate", "tri", (22.0, 42.0, 60.0)),
                "High": FuzzyTerm("High", "tri", (50.0, 68.0, 84.0)),
                "Critical": FuzzyTerm("Critical", "trap", (74.0, 86.0, 100.0, 100.0)),
            },
        )

        self.universe = np.linspace(0.0, 100.0, 201)
        self.rules: List[FuzzyRule] = self._build_rule_base()

    def _build_rule_base(self) -> List[FuzzyRule]:
        return [
            # Critical Rules
            FuzzyRule(
                "R01",
                [("rainfall_intensity", "Extreme"), ("soil_moisture", "Saturated"), ("slope_angle", "Very Steep")],
                "Critical",
                1.0,
                "Extreme cloudburst on saturated very steep terrain induces rapid shear failure.",
            ),
            FuzzyRule(
                "R02",
                [("pore_water_pressure", "Critical"), ("slope_angle", "Very Steep")],
                "Critical",
                1.0,
                "Critical pore pressure slashes effective normal stress on steep slopes.",
            ),
            FuzzyRule(
                "R03",
                [("pore_water_pressure", "Critical"), ("soil_moisture", "Saturated"), ("ground_vibration", "Elevated")],
                "Critical",
                1.0,
                "Dynamic vibration coupled with critical pore pressure triggers liquefaction/slip.",
            ),
            FuzzyRule(
                "R04",
                [("rainfall_intensity", "Extreme"), ("pore_water_pressure", "High"), ("slope_angle", "Steep")],
                "Critical",
                0.95,
                "Extreme rainfall intensity rapidly destabilizes already pressurized steep slopes.",
            ),
            FuzzyRule(
                "R05",
                [("ground_vibration", "High"), ("soil_moisture", "Saturated"), ("slope_angle", "Steep")],
                "Critical",
                1.0,
                "High ground tremor acting on saturated steep soil mass.",
            ),
            FuzzyRule(
                "R06",
                [("ground_vibration", "High"), ("slope_angle", "Very Steep")],
                "Critical",
                0.95,
                "Strong ground vibration on very steep rock/soil slopes.",
            ),
            # High Risk Rules
            FuzzyRule(
                "R07",
                [("rainfall_intensity", "High"), ("soil_moisture", "Wet"), ("slope_angle", "Steep")],
                "High",
                1.0,
                "Sustained heavy rainfall infiltrating wet steep hillside.",
            ),
            FuzzyRule(
                "R08",
                [("rainfall_intensity", "Extreme"), ("soil_moisture", "Wet"), ("slope_angle", "Moderate")],
                "High",
                0.95,
                "Extreme rainfall on wet moderate slope drives shallow debris-flow susceptibility.",
            ),
            FuzzyRule(
                "R09",
                [("pore_water_pressure", "High"), ("soil_moisture", "Saturated")],
                "High",
                0.95,
                "High piezometric head within fully saturated soil matrix.",
            ),
            FuzzyRule(
                "R10",
                [("pore_water_pressure", "High"), ("slope_angle", "Very Steep")],
                "High",
                0.95,
                "High subsurface pore pressure on very steep inclination.",
            ),
            FuzzyRule(
                "R11",
                [("soil_moisture", "Saturated"), ("slope_angle", "Very Steep"), ("rainfall_intensity", "Moderate")],
                "High",
                0.9,
                "Even moderate additional rain on saturated very steep slopes is hazardous.",
            ),
            FuzzyRule(
                "R12",
                [("ground_vibration", "Elevated"), ("pore_water_pressure", "High"), ("slope_angle", "Steep")],
                "High",
                0.95,
                "Elevated micro-tremors on pressurized steep slope.",
            ),
            FuzzyRule(
                "R13",
                [("rainfall_intensity", "High"), ("pore_water_pressure", "Medium"), ("slope_angle", "Very Steep")],
                "High",
                0.9,
                "Heavy rainfall on very steep slope with rising pore pressure.",
            ),
            FuzzyRule(
                "R14",
                [("ground_vibration", "High"), ("soil_moisture", "Normal"), ("slope_angle", "Moderate")],
                "High",
                0.85,
                "Severe ground vibration causes dynamic destabilization even in normal moisture.",
            ),
            # Moderate Risk Rules
            FuzzyRule(
                "R15",
                [("rainfall_intensity", "Moderate"), ("soil_moisture", "Normal"), ("slope_angle", "Moderate")],
                "Moderate",
                1.0,
                "Moderate rainfall and normal moisture on moderate terrain require watch status.",
            ),
            FuzzyRule(
                "R16",
                [("rainfall_intensity", "Moderate"), ("soil_moisture", "Wet"), ("slope_angle", "Gentle")],
                "Moderate",
                0.9,
                "Wet soil under moderate rainfall on gentle terrain causes minor slump watch.",
            ),
            FuzzyRule(
                "R17",
                [("rainfall_intensity", "High"), ("soil_moisture", "Dry"), ("slope_angle", "Moderate")],
                "Moderate",
                0.9,
                "Heavy rain onto initially dry soil builds infiltration front without immediate saturation.",
            ),
            FuzzyRule(
                "R18",
                [("pore_water_pressure", "Medium"), ("slope_angle", "Steep")],
                "Moderate",
                0.9,
                "Medium pore pressure on steep slopes warrants elevated vigilance.",
            ),
            FuzzyRule(
                "R19",
                [("soil_moisture", "Wet"), ("slope_angle", "Moderate"), ("ground_vibration", "Normal")],
                "Moderate",
                0.85,
                "Wet moderate slopes without seismic/vibration trigger remain at moderate risk.",
            ),
            FuzzyRule(
                "R20",
                [("ground_vibration", "Elevated"), ("slope_angle", "Steep"), ("soil_moisture", "Normal")],
                "Moderate",
                0.9,
                "Elevated ground vibration on steep unsaturated slope.",
            ),
            FuzzyRule(
                "R21",
                [("rainfall_intensity", "Low"), ("soil_moisture", "Saturated"), ("slope_angle", "Moderate")],
                "Moderate",
                0.85,
                "Antecedent saturation keeps moderate slopes in watch condition despite low current rain.",
            ),
            FuzzyRule(
                "R22",
                [("rainfall_intensity", "Extreme"), ("slope_angle", "Gentle"), ("soil_moisture", "Normal")],
                "Moderate",
                0.85,
                "Extreme rainfall on gentle slope creates localized runoff/erosion risk.",
            ),
            # Low Risk Rules
            FuzzyRule(
                "R23",
                [("rainfall_intensity", "Low"), ("soil_moisture", "Dry"), ("slope_angle", "Gentle")],
                "Low",
                1.0,
                "Dry, gentle slope under minimal rainfall represents stable baseline.",
            ),
            FuzzyRule(
                "R24",
                [("rainfall_intensity", "Low"), ("soil_moisture", "Normal"), ("pore_water_pressure", "Low")],
                "Low",
                1.0,
                "Low rainfall and low pore water pressure keep effective shear strength high.",
            ),
            FuzzyRule(
                "R25",
                [("soil_moisture", "Dry"), ("pore_water_pressure", "Low"), ("ground_vibration", "Normal")],
                "Low",
                0.95,
                "Dry unsaturated matrix with negligible pore pressure and ambient vibration.",
            ),
            FuzzyRule(
                "R26",
                [("rainfall_intensity", "Low"), ("slope_angle", "Moderate"), ("soil_moisture", "Dry"), ("ground_vibration", "Normal")],
                "Low",
                0.9,
                "Moderate slope remains stable under dry and calm conditions.",
            ),
            FuzzyRule(
                "R27",
                [("rainfall_intensity", "Moderate"), ("soil_moisture", "Dry"), ("slope_angle", "Gentle"), ("pore_water_pressure", "Low")],
                "Low",
                0.85,
                "Dry gentle slope absorbs moderate rain with low pore pressure buildup.",
            ),
        ]

    def get_membership_definitions(self) -> Dict[str, Any]:
        """Return sampled membership curves for all input variables and the output risk variable."""
        return {
            "inputs": {k: var.sample_curves() for k, var in self.variables.items()},
            "output": self.output_var.sample_curves(n_points=101),
            "rules": [
                {
                    "rule_id": r.rule_id,
                    "expression": r.description(),
                    "antecedents": [{"variable": v, "term": t} for v, t in r.antecedents],
                    "consequent": r.consequent,
                    "weight": r.weight,
                    "rationale": r.rationale,
                }
                for r in self.rules
            ],
        }

    def infer(self, inputs: Dict[str, Optional[float]]) -> Dict[str, Any]:
        """Execute full Mamdani inference: fuzzification, rule firing, aggregation, centroid defuzzification."""
        defaults = {
            "rainfall_intensity": 10.0,
            "soil_moisture": 40.0,
            "slope_angle": 22.0,
            "ground_vibration": 0.8,
            "pore_water_pressure": 20.0,
        }

        effective_inputs: Dict[str, float] = {}
        missing_fuzzy_inputs: List[str] = []
        for key, var in self.variables.items():
            raw = inputs.get(key)
            if raw is None or np.isnan(raw):
                effective_inputs[key] = defaults[key]
                missing_fuzzy_inputs.append(key)
            else:
                effective_inputs[key] = float(np.clip(raw, var.domain[0], var.domain[1]))

        # 1. Fuzzification
        fuzzified: Dict[str, Dict[str, float]] = {
            key: self.variables[key].fuzzify(effective_inputs[key])
            for key in self.variables
        }

        # 2. Rule evaluation & 3. Aggregation
        aggregated_curve = np.zeros_like(self.universe)
        evaluated_rules: List[Dict[str, Any]] = []

        # Precompute output term curves over universe
        output_curves = {
            term_name: np.asarray(term.eval(self.universe), dtype=float)
            for term_name, term in self.output_var.terms.items()
        }

        for rule in self.rules:
            ant_degrees = [fuzzified[var][term] for var, term in rule.antecedents]
            firing_strength = min(ant_degrees) * rule.weight
            if firing_strength > 0.0:
                clipped = np.minimum(firing_strength, output_curves[rule.consequent])
                aggregated_curve = np.maximum(aggregated_curve, clipped)

            evaluated_rules.append({
                "rule_id": rule.rule_id,
                "expression": rule.description(),
                "consequent": rule.consequent,
                "firing_strength": round(float(firing_strength), 4),
                "activated": firing_strength > 0.0,
                "antecedent_degrees": [
                    {"variable": var, "term": term, "degree": round(float(fuzzified[var][term]), 4)}
                    for var, term in rule.antecedents
                ],
                "rationale": rule.rationale,
            })

        # 4. Centroid Defuzzification
        area = float(np.sum(aggregated_curve))
        if area > 1e-9:
            centroid = float(np.sum(self.universe * aggregated_curve) / area)
            fallback_used = False
        else:
            # Conservative continuous fallback if extreme corner has zero rule overlap
            centroid = float(
                np.clip(
                    0.30 * (effective_inputs["rainfall_intensity"] / 1.5)
                    + 0.25 * effective_inputs["soil_moisture"]
                    + 0.20 * (effective_inputs["slope_angle"] / 0.65)
                    + 0.15 * (effective_inputs["pore_water_pressure"] / 1.2)
                    + 0.10 * (effective_inputs["ground_vibration"] / 0.15),
                    0.0,
                    100.0,
                )
            )
            fallback_used = True

        activated_rules = [r for r in evaluated_rules if r["activated"]]
        activated_rules.sort(key=lambda r: r["firing_strength"], reverse=True)

        # Sample aggregated curve at 51 points (step 2.0) for crisp frontend plotting
        agg_points = [
            {"x": round(float(self.universe[i]), 1), "membership": round(float(aggregated_curve[i]), 4)}
            for i in range(0, len(self.universe), 4)
        ]

        # Dominant linguistic output
        output_memberships = self.output_var.fuzzify(centroid)
        dominant_term = max(output_memberships.items(), key=lambda kv: kv[1])[0]

        return {
            "fuzzy_risk": round(centroid, 2),
            "dominant_linguistic_risk": dominant_term,
            "output_memberships": output_memberships,
            "fuzzified_inputs": fuzzified,
            "effective_inputs": {k: round(v, 3) for k, v in effective_inputs.items()},
            "missing_fuzzy_inputs": missing_fuzzy_inputs,
            "activated_rules": activated_rules,
            "total_rules": len(self.rules),
            "active_rule_count": len(activated_rules),
            "aggregated_curve": agg_points,
            "defuzzification_method": "Centroid (Center of Gravity)",
            "fallback_used": fallback_used,
        }
