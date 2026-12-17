import React, { useState } from 'react';
import { ChevronRight, GraduationCap, Play, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { HybridPrediction } from '../types';
import { RiskGauge } from '../components/RiskGauge';

const EVALUATION_SECTIONS = [
  { title: '1. Problem Statement', body: 'Rainfall-induced landslides cause severe loss of life and infrastructure disruption in mountainous regions. Purely threshold-based rain gauges ignore nonlinear geotechnical interactions such as pore water pressure, antecedent soil saturation, and slope geometry.' },
  { title: '2. Motivation', body: 'Disaster managers need predictions that are both statistically accurate and human-interpretable. Black-box deep networks lack rule transparency, whereas standalone rule engines cannot automatically adapt nonlinear interaction boundaries from data.' },
  { title: '3. Objectives', body: 'Design, implement, and validate a genuine Hybrid Neuro-Fuzzy Early Warning prototype combining PyTorch ANN learning, Mamdani fuzzy expert reasoning, real-time IoT simulation, Explainable AI, and geospatial alerting.' },
  { title: '4. Existing System Limitations', body: 'Conventional early warning systems often rely on static rainfall intensity-duration curves, single-sensor thresholds, opaque ML models without uncertainty quantification, or delayed manual reporting.' },
  { title: '5. Proposed System', body: 'LANDGUARD AI integrates an 8-feature PyTorch MLP with a 27-rule Mamdani Fuzzy Inference System via configurable weighted fusion, backed by anomaly-aware IoT simulation and automated 4-tier early warning protocols.' },
  { title: '6. Soft Computing Methodology', body: 'Combines connectionist learning (ANN) for nonlinear pattern extraction with approximate reasoning (Fuzzy Logic) for linguistic uncertainty handling—the core synergy of hybrid soft computing.' },
  { title: '7. ANN Architecture', body: 'Input(8) → Linear(64)+LayerNorm+GELU+Dropout(0.15) → Linear(32)+LayerNorm+GELU+Dropout(0.15) → Linear(16)+GELU → Logit(1), trained with class-imbalance weighted BCEWithLogitsLoss and AdamW.' },
  { title: '8. Fuzzy Inference Architecture', body: 'Mamdani FIS with trapezoidal/triangular membership functions across 5 variables, min-conjunction rule evaluation across 27 domain rules, max-aggregation over [0, 100], and Center-of-Gravity centroid defuzzification.' },
  { title: '9. Hybrid Fusion Mechanism', body: 'Final Risk = α·ANN_Risk + (1−α)·Fuzzy_Risk. Default demonstration α=0.60 is explicitly configurable and benchmarked across α ∈ [0, 1] on held-out spatial clusters.' },
  { title: '10. System Architecture', body: 'Modular pipeline: Simulated/Hardware IoT Ingestion → Leakage-Free Preprocessing → Parallel ANN & Fuzzy Engines → Hybrid Fusion & Deterministic XAI → Risk Classifier → SQLite + WebSocket Dashboard.' },
  { title: '11. Core Algorithms', body: 'Spatial cluster group splitting (preventing spatial/temporal leakage), train-only median imputation, Monte Carlo Dropout epistemic uncertainty, PyTorch autograd sensitivity, and Mamdani centroid integration.' },
  { title: '12. Experimental Results', body: 'Evaluated on held-out terrain clusters from the 3,600-sample synthetic physics-informed dataset, achieving strong ROC-AUC and F1 separation while preserving full rule traceability (see ANN Insights tab for live exact metrics).' },
  { title: '13. Limitations', body: 'Current training & telemetry use a clearly labeled synthetic physics-informed dataset and simulated stations rather than calibrated site-specific field piezometer inventories.' },
  { title: '14. Future Enhancements', body: 'Integrate physical ESP32/LoRaWAN field nodes via /api/iot/ingest, calibrate on historical regional landslide inventories (e.g., NASA GLC / geological surveys), and migrate SQLite to TimescaleDB.' },
  { title: '15. Conclusion', body: 'LANDGUARD AI demonstrates how hybrid neuro-fuzzy soft computing bridges predictive power and transparent emergency decision support.' },
];

export const AboutPresentationPage: React.FC = () => {
  const [walkthroughStep, setWalkthroughStep] = useState<number>(0);
  const [demoPred, setDemoPred] = useState<HybridPrediction | null>(null);
  const [loading, setLoading] = useState(false);

  const runWalkthrough = async () => {
    setLoading(true);
    try {
      const res = await api.predict(
        {
          rainfall_intensity: 88,
          cumulative_rainfall: 265,
          soil_moisture: 86,
          ground_vibration: 4.1,
          slope_angle: 45,
          soil_saturation: 89,
          temperature: 15.5,
          pore_water_pressure: 86,
        },
        0.6,
        undefined,
        'academic_demo'
      );
      setDemoPred(res);
      setWalkthroughStep(1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-cyan-400" /> Academic Presentation Mode & Interactive Evaluator Walkthrough
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Structured viva/evaluation briefing plus live step-by-step trace of one complete neuro-fuzzy prediction.
          </p>
        </div>
        <button
          onClick={runWalkthrough}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" /> {loading ? 'Running Live Trace...' : 'Start Live Evaluation Walkthrough'}
        </button>
      </div>

      {/* Interactive Step-by-Step Walkthrough */}
      {demoPred && (
        <div className="glass-panel rounded-xl p-5 border border-cyan-500/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Interactive Prediction Walkthrough (Step {walkthroughStep} / 4)
            </h3>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((step) => (
                <button
                  key={step}
                  onClick={() => setWalkthroughStep(step)}
                  className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer ${
                    walkthroughStep === step ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  Step {step}
                </button>
              ))}
              <button
                onClick={() => setWalkthroughStep((s) => (s < 4 ? s + 1 : 1))}
                className="flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-indigo-500/25 text-indigo-200 cursor-pointer"
              >
                Next <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {walkthroughStep === 1 && (
            <div className="text-xs text-slate-200 space-y-2">
              <div className="font-semibold text-white">Step 1: Raw Telemetry & Preprocessing</div>
              <p>
                Sample extreme monsoon input: Rainfall = 88 mm/hr, 72h Cum = 265 mm, Moisture = 86%, Pore Pressure = 86 kPa, Slope = 45°, Vibration = 4.1 mm/s.
                Values are validated, missing channels checked (0 missing), and Z-score standardized using training-fold statistics.
              </p>
            </div>
          )}

          {walkthroughStep === 2 && (
            <div className="text-xs text-slate-200 space-y-2">
              <div className="font-semibold text-cyan-300">Step 2: PyTorch ANN Inference & Autograd Sensitivity</div>
              <p>
                ANN outputs landslide probability <strong>{(demoPred.ann.probability * 100).toFixed(1)}%</strong> (Score: <strong>{demoPred.ann_risk.toFixed(1)}</strong>),
                with MC Dropout epistemic uncertainty σ = {demoPred.ann.epistemic_uncertainty.toFixed(3)} and confidence {(demoPred.ann.confidence * 100).toFixed(0)}%.
                Top autograd driver: <strong>{demoPred.explanation.top_contributing_factors[0]?.label}</strong>.
              </p>
            </div>
          )}

          {walkthroughStep === 3 && (
            <div className="text-xs text-slate-200 space-y-2">
              <div className="font-semibold text-indigo-300">Step 3: Mamdani Fuzzy Inference & Centroid Defuzzification</div>
              <p>
                Fuzzification activated <strong>{demoPred.fuzzy.active_rule_count}</strong> rules. Top rule:{' '}
                <code className="text-indigo-200">{demoPred.explanation.top_activated_rules[0]?.expression}</code> (strength{' '}
                {((demoPred.explanation.top_activated_rules[0]?.firing_strength ?? 0) * 100).toFixed(0)}%). Centroid defuzzification yields{' '}
                <strong>{demoPred.fuzzy_risk.toFixed(1)}/100</strong> ({demoPred.fuzzy.dominant_linguistic_risk}).
              </p>
            </div>
          )}

          {walkthroughStep === 4 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <RiskGauge
                score={demoPred.hybrid_risk}
                level={demoPred.risk_level}
                label={demoPred.risk_label}
                annScore={demoPred.ann_risk}
                fuzzyScore={demoPred.fuzzy_risk}
                size="sm"
              />
              <div className="md:col-span-2 text-xs text-slate-200 space-y-2">
                <div className="font-semibold text-white">Step 4: Hybrid Fusion & Early Warning Output</div>
                <p>{demoPred.explanation.narrative}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 15 Academic Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {EVALUATION_SECTIONS.map((sec) => (
          <div key={sec.title} className="glass-panel rounded-xl p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-cyan-300">{sec.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{sec.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
