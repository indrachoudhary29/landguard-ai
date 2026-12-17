export type RiskLevel = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export interface SensorInputs {
  rainfall_intensity: number | null;
  cumulative_rainfall: number | null;
  soil_moisture: number | null;
  ground_vibration: number | null;
  slope_angle: number | null;
  soil_saturation: number | null;
  temperature: number | null;
  pore_water_pressure: number | null;
}

export interface LocalSensitivityItem {
  feature: keyof SensorInputs;
  label: string;
  value: number | null;
  effective_value: number;
  imputed: boolean;
  unit: string;
  z_score: number;
  gradient_sensitivity: number;
  relative_contribution: number;
  direction: 'increases_risk' | 'reduces_risk';
}

export interface AnnPrediction {
  probability: number;
  risk_score: number;
  mc_mean_score: number;
  epistemic_uncertainty: number;
  confidence: number;
  imputed_fields: string[];
  out_of_bounds_fields: string[];
  local_sensitivity: LocalSensitivityItem[];
}

export interface ActivatedFuzzyRule {
  rule_id: string;
  expression: string;
  consequent: string;
  firing_strength: number;
  activated: boolean;
  antecedent_degrees: { variable: string; term: string; degree: number }[];
  rationale: string;
}

export interface FuzzyPrediction {
  fuzzy_risk: number;
  dominant_linguistic_risk: string;
  output_memberships: Record<string, number>;
  fuzzified_inputs: Record<string, Record<string, number>>;
  effective_inputs: Record<string, number>;
  missing_fuzzy_inputs: string[];
  activated_rules: ActivatedFuzzyRule[];
  total_rules: number;
  active_rule_count: number;
  aggregated_curve: { x: number; membership: number }[];
  defuzzification_method: string;
  fallback_used: boolean;
}

export interface HybridExplanation {
  narrative: string;
  fusion_breakdown: {
    alpha: number;
    ann_weight_pct: number;
    fuzzy_weight_pct: number;
    ann_contribution: number;
    fuzzy_contribution: number;
    model_divergence: number;
    agreement_status: string;
  };
  top_contributing_factors: LocalSensitivityItem[];
  top_activated_rules: ActivatedFuzzyRule[];
  delta_from_previous: {
    previous_hybrid_risk: number;
    previous_risk_level: string;
    risk_delta: number;
    trend: 'increasing' | 'decreasing' | 'stable';
    changed_parameters: { feature: string; label: string; delta: number; unit: string }[];
  } | null;
  recommended_precautions: string[];
  administrative_response: string;
  warning_message: string;
}

export interface HybridPrediction {
  alpha: number;
  ann_risk: number;
  fuzzy_risk: number;
  hybrid_risk: number;
  risk_level: RiskLevel;
  risk_label: string;
  risk_color: string;
  risk_description: string;
  ann: AnnPrediction;
  fuzzy: FuzzyPrediction;
  explanation: HybridExplanation;
  inputs: SensorInputs;
}

export interface StationMeta {
  station_id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  elevation_m: number;
  base_slope: number;
  regime: string;
  fault_mode: string;
  is_simulated: boolean;
  location_note: string;
}

export interface StationSnapshot {
  station: StationMeta;
  timestamp: string;
  is_simulated: boolean;
  inputs: SensorInputs;
  missing_fields: string[];
  anomalies: { sensor: string; type: string; severity: string; message: string }[];
  sensor_health: Record<string, string>;
  overall_sensor_status: string;
  prediction: HybridPrediction;
  trend?: {
    timestamp: string;
    hybrid_risk: number;
    ann_risk: number;
    fuzzy_risk: number;
    rainfall_intensity: number | null;
    soil_moisture: number | null;
    pore_water_pressure: number | null;
  }[];
}

export interface AlertItem {
  id: number;
  station_id: string;
  station_name: string;
  timestamp: string;
  risk_level: RiskLevel;
  severity: string;
  hybrid_risk: number;
  ann_risk: number;
  fuzzy_risk: number;
  warning_message: string;
  recommended_action: string;
  acknowledged: boolean;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
  is_simulated: boolean;
}

export interface RiskLevelMeta {
  level: RiskLevel;
  label: string;
  min_score: number;
  max_score: number;
  color: string;
  description: string;
  precautions: string[];
  warning_message: string;
  admin_response: string;
}

export interface OverviewResponse {
  timestamp: string;
  alpha: number;
  simulator_running: boolean;
  interval_seconds: number;
  unacknowledged_alerts: number;
  total_alerts: number;
  risk_levels: RiskLevelMeta[];
  feature_metadata: Record<string, { label: string; unit: string; min: number; max: number }>;
  stations: StationSnapshot[];
}
