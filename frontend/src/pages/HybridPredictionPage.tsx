import React, { useEffect, useState } from 'react';
import { Download, PlayCircle, Sliders, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import type { HybridPrediction, SensorInputs } from '../types';
import { RiskGauge } from '../components/RiskGauge';
import { XaiPanel } from '../components/XaiPanel';

interface HybridPredictionPageProps {
  defaultAlpha: number;
  onAlphaChange: (newAlpha: number) => void;
}

const SLIDER_SPECS: {
  key: keyof SensorInputs;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: 'rainfall_intensity', label: 'Rainfall Intensity', unit: 'mm/hr', min: 0, max: 145, step: 1 },
  { key: 'cumulative_rainfall', label: 'Cumulative Rainfall (72h)', unit: 'mm', min: 0, max: 480, step: 5 },
  { key: 'soil_moisture', label: 'Soil Moisture', unit: '%', min: 5, max: 99, step: 1 },
  { key: 'pore_water_pressure', label: 'Pore Water Pressure', unit: 'kPa', min: 0, max: 118, step: 1 },
  { key: 'slope_angle', label: 'Slope Angle', unit: 'deg', min: 2, max: 62, step: 0.5 },
  { key: 'ground_vibration', label: 'Ground Vibration', unit: 'mm/s', min: 0, max: 14.5, step: 0.1 },
  { key: 'soil_saturation', label: 'Soil Saturation', unit: '%', min: 5, max: 100, step: 1 },
  { key: 'temperature', label: 'Ambient Temperature', unit: '°C', min: -2, max: 42, step: 0.5 },
];

export const HybridPredictionPage: React.FC<HybridPredictionPageProps> = ({
  defaultAlpha,
  onAlphaChange,
}) => {
  const [inputs, setInputs] = useState<SensorInputs>({
    rainfall_intensity: 58,
    cumulative_rainfall: 185,
    soil_moisture: 74,
    ground_vibration: 2.2,
    slope_angle: 39,
    soil_saturation: 78,
    temperature: 17,
    pore_water_pressure: 64,
  });
  const [alpha, setAlpha] = useState<number>(defaultAlpha);
  const [prediction, setPrediction] = useState<HybridPrediction | null>(null);
  const [scenarios, setScenarios] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const runPrediction = async (inp: SensorInputs, a: number) => {
    setLoading(true);
    try {
      const [pred, scen] = await Promise.all([
        api.predict(inp, a, undefined, 'manual_whatif'),
        api.compareScenarios(inp.slope_angle ?? 35, a),
      ]);
      setPrediction(pred);
      setScenarios(scen.scenarios);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runPrediction(inputs, alpha);
  }, []);

  const applyPreset = (preset: 'low' | 'moderate' | 'critical') => {
    const map: Record<string, SensorInputs> = {
      low: {
        rainfall_intensity: 4,
        cumulative_rainfall: 18,
        soil_moisture: 24,
        ground_vibration: 0.3,
        slope_angle: 14,
        soil_saturation: 26,
        temperature: 25,
        pore_water_pressure: 12,
      },
      moderate: {
        rainfall_intensity: 34,
        cumulative_rainfall: 110,
        soil_moisture: 58,
        ground_vibration: 1.5,
        slope_angle: 31,
        soil_saturation: 62,
        temperature: 19,
        pore_water_pressure: 42,
      },
      critical: {
        rainfall_intensity: 118,
        cumulative_rainfall: 390,
        soil_moisture: 94,
        ground_vibration: 7.4,
        slope_angle: 51,
        soil_saturation: 96,
        temperature: 14,
        pore_water_pressure: 104,
      },
    };
    const next = map[preset];
    setInputs(next);
    runPrediction(next, alpha);
  };

  const downloadReport = () => {
    if (!prediction) return;
    const content = [
      '# LANDGUARD AI — Hybrid Neuro-Fuzzy Prediction Report (Academic Prototype)',
      `Generated: ${new Date().toISOString()}`,
      '',
      `## Summary`,
      `- Final Hybrid Risk: ${prediction.hybrid_risk}/100 (${prediction.risk_level} — ${prediction.risk_label})`,
      `- PyTorch ANN Prediction: ${prediction.ann_risk}/100 (Confidence: ${(prediction.ann.confidence * 100).toFixed(1)}%, MC Uncertainty: ${prediction.ann.epistemic_uncertainty})`,
      `- Mamdani Fuzzy Score: ${prediction.fuzzy_risk}/100 (${prediction.fuzzy.dominant_linguistic_risk})`,
      `- Fusion Weight (alpha): ${prediction.alpha}`,
      '',
      '## Input Parameters',
      ...Object.entries(prediction.inputs).map(([k, v]) => `- ${k}: ${v ?? 'MISSING'}`),
      '',
      '## Explainable AI Reasoning',
      prediction.explanation.narrative,
      '',
      '## Top Activated Fuzzy Rules',
      ...prediction.explanation.top_activated_rules.map(
        (r) => `- [${r.rule_id}] (strength=${r.firing_strength}) ${r.expression}`
      ),
      '',
      '## Recommended Precautions',
      ...prediction.explanation.recommended_precautions.map((p) => `- ${p}`),
      '',
      'Disclaimer: Prototype decision-support output; not an officially certified emergency warning service.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `landguard_prediction_report_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scenarioChartData = scenarios.map((s) => ({
    name: s.scenario.replace(' Rainfall', ''),
    ANN: s.prediction.ann_risk,
    Fuzzy: s.prediction.fuzzy_risk,
    Hybrid: s.prediction.hybrid_risk,
  }));

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" /> Interactive What-If Simulator & Hybrid Fusion Lab
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Adjust environmental variables and fusion weight α to observe real-time ANN, Mamdani Fuzzy, and Hybrid responses.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => applyPreset('low')}
            className="px-3 py-1.5 rounded-lg text-xs bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 cursor-pointer"
          >
            Preset: Dry / Stable
          </button>
          <button
            onClick={() => applyPreset('moderate')}
            className="px-3 py-1.5 rounded-lg text-xs bg-amber-500/15 border border-amber-500/35 text-amber-300 cursor-pointer"
          >
            Preset: Monsoon Watch
          </button>
          <button
            onClick={() => applyPreset('critical')}
            className="px-3 py-1.5 rounded-lg text-xs bg-red-500/15 border border-red-500/35 text-red-300 cursor-pointer"
          >
            Preset: Cloudburst Failure
          </button>
          {prediction && (
            <button
              onClick={downloadReport}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400/50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Report (.md)
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Parameter Controls */}
        <div className="lg:col-span-5 glass-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Environmental & Geotechnical Controls</h3>
            <button
              disabled={loading}
              onClick={() => runPrediction(inputs, alpha)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition cursor-pointer"
            >
              <PlayCircle className="w-3.5 h-3.5" /> {loading ? 'Computing...' : 'Run Hybrid Inference'}
            </button>
          </div>

          <div className="space-y-3">
            {SLIDER_SPECS.map((spec) => {
              const val = inputs[spec.key] ?? spec.min;
              return (
                <div key={spec.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{spec.label}</span>
                    <span className="font-mono text-cyan-300">
                      {val} {spec.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    value={val}
                    onChange={(e) => {
                      const next = { ...inputs, [spec.key]: parseFloat(e.target.value) };
                      setInputs(next);
                      runPrediction(next, alpha);
                    }}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>

          {/* Alpha Fusion Configurator */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-indigo-300">Fusion Weight α (ANN vs Fuzzy)</span>
              <span className="font-mono text-white">
                α = {alpha.toFixed(2)} (ANN {Math.round(alpha * 100)}% / Fuzzy {Math.round((1 - alpha) * 100)}%)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={alpha}
              onChange={(e) => {
                const nextA = parseFloat(e.target.value);
                setAlpha(nextA);
                onAlphaChange(nextA);
                runPrediction(inputs, nextA);
              }}
              className="w-full accent-indigo-400 cursor-pointer"
            />
            <p className="text-[11px] text-slate-400">
              Default α = 0.60 is an initial demonstration setting; see ANN Model Insights for the empirical α validation sweep.
            </p>
          </div>
        </div>

        {/* Live Result & Scenario Comparison */}
        <div className="lg:col-span-7 space-y-5">
          {prediction && (
            <div className="glass-panel rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <RiskGauge
                score={prediction.hybrid_risk}
                level={prediction.risk_level}
                label={prediction.risk_label}
                annScore={prediction.ann_risk}
                fuzzyScore={prediction.fuzzy_risk}
                size="sm"
              />
              <div className="space-y-3">
                <div className="glass-panel-subtle rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">PyTorch ANN Prediction</div>
                  <div className="text-xl font-bold font-mono text-cyan-400">
                    {prediction.ann_risk.toFixed(1)} / 100
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Confidence {(prediction.ann.confidence * 100).toFixed(0)}% · Epistemic σ ={' '}
                    {prediction.ann.epistemic_uncertainty.toFixed(3)}
                  </div>
                </div>
                <div className="glass-panel-subtle rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Mamdani Fuzzy Score</div>
                  <div className="text-xl font-bold font-mono text-indigo-400">
                    {prediction.fuzzy_risk.toFixed(1)} / 100
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {prediction.fuzzy.dominant_linguistic_risk} · {prediction.fuzzy.active_rule_count} rules activated
                  </div>
                </div>
                <div className="glass-panel-subtle rounded-lg p-3 border border-cyan-500/25">
                  <div className="text-[11px] text-cyan-300 font-semibold">Mathematical Fusion & Threshold Selection</div>
                  <div className="text-[11px] font-mono text-slate-200 mt-1">
                    R = {prediction.alpha.toFixed(2)}×{prediction.ann_risk.toFixed(1)} + {(1 - prediction.alpha).toFixed(2)}×{prediction.fuzzy_risk.toFixed(1)} ={' '}
                    <strong className="text-cyan-300">{prediction.hybrid_risk.toFixed(2)}</strong>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Category <strong className="text-white">{prediction.risk_level}</strong> selected via threshold band:{' '}
                    {prediction.hybrid_risk < 30
                      ? '[0.0, 30.0) → GREEN'
                      : prediction.hybrid_risk < 55
                      ? '[30.0, 55.0) → YELLOW'
                      : prediction.hybrid_risk < 78
                      ? '[55.0, 78.0) → ORANGE'
                      : '[78.0, 100.0] → RED'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Scenario Comparison */}
          <div className="glass-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-cyan-400" /> Rainfall Scenario Comparison (Slope = {inputs.slope_angle}°)
                </h3>
                <p className="text-xs text-slate-400">Normal vs Heavy vs Extreme Rainfall at current slope inclination</p>
              </div>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scenarioChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1426',
                      border: '1px solid rgba(56,189,248,0.3)',
                      borderRadius: '8px',
                      fontSize: '11px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="ANN" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Fuzzy" fill="#818cf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Hybrid" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {prediction && <XaiPanel prediction={prediction} />}
    </div>
  );
};
