import React, { useEffect, useState } from 'react';
import { Layers, Sliders } from 'lucide-react';
import { api } from '../api/client';
import type { FuzzyPrediction, SensorInputs } from '../types';
import { AggregatedCentroidChart, MembershipChart } from '../components/MembershipChart';

export const FuzzyExplorerPage: React.FC = () => {
  const [defs, setDefs] = useState<any>(null);
  const [inputs, setInputs] = useState<SensorInputs>({
    rainfall_intensity: 72,
    cumulative_rainfall: 210,
    soil_moisture: 79,
    ground_vibration: 2.8,
    slope_angle: 41,
    soil_saturation: 81,
    temperature: 17,
    pore_water_pressure: 76,
  });
  const [result, setResult] = useState<FuzzyPrediction | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'active'>('active');

  useEffect(() => {
    api.getFuzzyDefinitions().then(setDefs);
    api.inferFuzzy(inputs).then(setResult);
  }, []);

  const updateVar = (key: keyof SensorInputs, value: number) => {
    const next = { ...inputs, [key]: value };
    setInputs(next);
    api.inferFuzzy(next).then(setResult);
  };

  if (!defs || !result) {
    return <div className="glass-panel rounded-xl p-6 text-sm text-slate-300">Loading Mamdani Fuzzy Engine...</div>;
  }

  const sliderConfigs: { key: keyof SensorInputs; label: string; min: number; max: number; unit: string }[] = [
    { key: 'rainfall_intensity', label: 'Rainfall Intensity', min: 0, max: 150, unit: 'mm/hr' },
    { key: 'soil_moisture', label: 'Soil Moisture', min: 0, max: 100, unit: '%' },
    { key: 'slope_angle', label: 'Slope Angle', min: 0, max: 65, unit: 'deg' },
    { key: 'ground_vibration', label: 'Ground Vibration', min: 0, max: 15, unit: 'mm/s' },
    { key: 'pore_water_pressure', label: 'Pore Water Pressure', min: 0, max: 120, unit: 'kPa' },
  ];

  const activeMap = new Map(result.activated_rules.map((r) => [r.rule_id, r]));
  const rulesToShow = defs.rules
    .map((r: any) => ({
      ...r,
      firing_strength: activeMap.get(r.rule_id)?.firing_strength ?? 0,
      activated: activeMap.has(r.rule_id),
    }))
    .filter((r: any) => (filterMode === 'active' ? r.activated : true))
    .sort((a: any, b: any) => b.firing_strength - a.firing_strength);

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" /> Mamdani Fuzzy Rule Explorer & Membership Visualizer
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect fuzzification degrees μ(x), min-conjunction rule firing, max aggregation, and centroid defuzzification.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-xs font-mono text-indigo-200">
            Fuzzy Score: <strong>{result.fuzzy_risk.toFixed(2)}</strong> ({result.dominant_linguistic_risk})
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-cyan-300">
            Active Rules: {result.active_rule_count} / {result.total_rules}
          </div>
        </div>
      </div>

      {/* Interactive Sliders + Fuzzification Degrees */}
      <div className="glass-panel rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
          <Sliders className="w-4 h-4" /> Test Fuzzy Inputs & Live Fuzzification Degrees
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {sliderConfigs.map((cfg) => {
            const val = inputs[cfg.key] ?? 0;
            const degrees = result.fuzzified_inputs[cfg.key] || {};
            return (
              <div key={cfg.key} className="glass-panel-subtle rounded-xl p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">{cfg.label}</span>
                  <span className="font-mono text-cyan-300">
                    {val} {cfg.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={cfg.min}
                  max={cfg.max}
                  step={cfg.key === 'ground_vibration' ? 0.2 : 1}
                  value={val}
                  onChange={(e) => updateVar(cfg.key, parseFloat(e.target.value))}
                  className="w-full accent-indigo-400 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1 pt-1">
                  {Object.entries(degrees).map(([term, deg]) => (
                    <span
                      key={term}
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        deg > 0 ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/30' : 'bg-slate-900 text-slate-500'
                      }`}
                    >
                      {term}: {deg.toFixed(2)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Membership Curves Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Object.values(defs.inputs).map((v: any) => (
          <MembershipChart
            key={v.key}
            title={v.label}
            unit={v.unit}
            terms={v.terms}
            points={v.points}
            currentValue={inputs[v.key as keyof SensorInputs]}
          />
        ))}
        <AggregatedCentroidChart curve={result.aggregated_curve} centroid={result.fuzzy_risk} />
      </div>

      {/* Rule Base Table */}
      <div className="glass-panel rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">Mamdani Rule Base ({defs.rules.length} Rules)</h3>
          <div className="flex gap-2 text-xs">
            <button
              onClick={() => setFilterMode('active')}
              className={`px-3 py-1 rounded-lg border cursor-pointer ${
                filterMode === 'active'
                  ? 'bg-indigo-500/25 border-indigo-400 text-indigo-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Activated Only ({result.active_rule_count})
            </button>
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-lg border cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-indigo-500/25 border-indigo-400 text-indigo-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              All Rules ({defs.rules.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Rule Expression</th>
                <th className="py-2 pr-3">Consequent</th>
                <th className="py-2 pr-3">Firing Strength</th>
                <th className="py-2">Geotechnical Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rulesToShow.map((r: any) => (
                <tr key={r.rule_id} className={r.activated ? 'bg-indigo-950/20' : 'opacity-65'}>
                  <td className="py-2.5 pr-3 font-mono text-cyan-300">{r.rule_id}</td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-200">{r.expression}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold">{r.consequent}</span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-slate-800 rounded overflow-hidden">
                        <div className="h-full bg-indigo-400" style={{ width: `${r.firing_strength * 100}%` }} />
                      </div>
                      <span className={r.activated ? 'text-indigo-300 font-bold' : 'text-slate-500'}>
                        {(r.firing_strength * 100).toFixed(0)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 text-slate-400">{r.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
