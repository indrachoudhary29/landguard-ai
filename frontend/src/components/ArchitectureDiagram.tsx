import React, { useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';

interface Stage {
  id: string;
  title: string;
  subtitle: string;
  layer: string;
  details: string[];
  color: string;
}

const STAGES: Stage[] = [
  {
    id: 'iot',
    title: '1. IoT & Environmental Ingestion',
    subtitle: 'Simulated Telemetry + ESP32/MQTT Ready',
    layer: 'Edge / Ingestion',
    color: 'border-sky-500/40 text-sky-300',
    details: [
      'Captures 8 parameters: rainfall intensity, 72h cumulative rain, soil moisture, vibration, slope, saturation, temperature, pore pressure.',
      'Detects packet dropout, stuck-at-zero sensor faults, and rate-of-change spikes in real time.',
      'Exposes /api/iot/ingest for future ESP32/Arduino/MQTT hardware gateways.',
    ],
  },
  {
    id: 'prep',
    title: '2. Preprocessing & Imputation',
    subtitle: 'Leakage-Free Train Median + Z-Score',
    layer: 'Data Conditioning',
    color: 'border-cyan-500/40 text-cyan-300',
    details: [
      'Applies training-fold medians to missing channels (no test-set statistics leaked).',
      'Standardizes inputs via Z-score normalization before ANN inference.',
      'Flags out-of-distribution values and reduces confidence accordingly.',
    ],
  },
  {
    id: 'dual',
    title: '3. Parallel Dual Soft-Computing Core',
    subtitle: 'PyTorch MLP ANN + Mamdani Fuzzy Engine',
    layer: 'Hybrid Intelligence',
    color: 'border-indigo-500/40 text-indigo-300',
    details: [
      'ANN Branch: 8→64→32→16→1 MLP with LayerNorm, GELU, class-weighted loss, MC Dropout uncertainty, and autograd sensitivity.',
      'Fuzzy Branch: 27-rule Mamdani engine with trapezoidal/triangular MFs, min-max aggregation, and centroid defuzzification.',
    ],
  },
  {
    id: 'fusion',
    title: '4. Validated Hybrid Fusion & XAI',
    subtitle: 'α·ANN + (1−α)·Fuzzy + Deterministic NLG',
    layer: 'Decision Fusion',
    color: 'border-violet-500/40 text-violet-300',
    details: [
      'Fuses data-driven ANN probability with expert fuzzy risk using configurable α (default demo α=0.60, swept across [0..1]).',
      'Produces deterministic natural-language explanations, feature drivers, activated rules, and delta vs previous state.',
    ],
  },
  {
    id: 'ews',
    title: '5. Classification, Early Warning & Persistence',
    subtitle: '4-Tier Alerting + SQLite/PostgreSQL + WebSockets',
    layer: 'Command & Delivery',
    color: 'border-orange-500/40 text-orange-300',
    details: [
      'Maps final score to GREEN (<30), YELLOW (30–54.9), ORANGE (55–77.9), RED (≥78).',
      'Logs alerts and telemetry in SQLite (SQLAlchemy ORM ready for PostgreSQL migration) and broadcasts live via WebSockets.',
    ],
  },
];

export const ArchitectureDiagram: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('dual');
  const active = STAGES.find((s) => s.id === activeId) || STAGES[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
        {STAGES.map((st, idx) => (
          <React.Fragment key={st.id}>
            <button
              onClick={() => setActiveId(st.id)}
              className={`flex-1 text-left rounded-xl p-3.5 border transition-all cursor-pointer ${
                activeId === st.id
                  ? `bg-slate-800/95 ${st.color} shadow-lg shadow-cyan-950/40 scale-[1.01]`
                  : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{st.layer}</div>
              <div className="text-xs font-bold mt-1">{st.title}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{st.subtitle}</div>
            </button>
            {idx < STAGES.length - 1 && (
              <div className="flex items-center justify-center text-cyan-500/60 py-1 lg:py-0">
                <ArrowRight className="w-4 h-4 hidden lg:block" />
                <ArrowDown className="w-4 h-4 lg:hidden" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      <div className="glass-panel-subtle rounded-xl p-4">
        <div className="text-xs font-mono uppercase text-cyan-400 mb-1">Selected Stage Details — {active.layer}</div>
        <h4 className="text-sm font-bold text-slate-100 mb-2">{active.title}</h4>
        <ul className="list-disc list-inside text-xs text-slate-300 space-y-1.5">
          {active.details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
