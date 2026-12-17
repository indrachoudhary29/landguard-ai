import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface MembershipChartProps {
  title: string;
  unit: string;
  terms: string[];
  points: Record<string, number>[];
  currentValue?: number | null;
}

const TERM_COLORS: Record<string, string> = {
  Low: '#10b981',
  Dry: '#10b981',
  Gentle: '#10b981',
  Normal: '#38bdf8',
  Medium: '#f59e0b',
  Moderate: '#f59e0b',
  Elevated: '#f59e0b',
  Wet: '#f97316',
  Steep: '#f97316',
  High: '#f97316',
  Extreme: '#ef4444',
  Saturated: '#ef4444',
  'Very Steep': '#ef4444',
  Critical: '#ef4444',
};

export const MembershipChart: React.FC<MembershipChartProps> = ({
  title,
  unit,
  terms,
  points,
  currentValue,
}) => {
  return (
    <div className="glass-panel rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-100">{title}</h4>
          <p className="text-xs text-slate-400">Universe ({unit}) vs Membership μ(x)</p>
        </div>
        {currentValue !== undefined && currentValue !== null && (
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 font-mono text-xs">
            x = {currentValue.toFixed(1)} {unit}
          </span>
        )}
      </div>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis dataKey="x" stroke="#64748b" tick={{ fontSize: 10 }} />
            <YAxis domain={[0, 1]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0b1426',
                border: '1px solid rgba(56,189,248,0.3)',
                borderRadius: '8px',
                fontSize: '11px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            {terms.map((t) => (
              <Line
                key={t}
                type="linear"
                dataKey={t}
                stroke={TERM_COLORS[t] || '#38bdf8'}
                strokeWidth={2}
                dot={false}
              />
            ))}
            {currentValue !== undefined && currentValue !== null && (
              <ReferenceLine
                x={currentValue}
                stroke="#f8fafc"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface AggregatedCentroidChartProps {
  curve: { x: number; membership: number }[];
  centroid: number;
}

export const AggregatedCentroidChart: React.FC<AggregatedCentroidChartProps> = ({ curve, centroid }) => {
  return (
    <div className="glass-panel rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-100">Aggregated Output Fuzzy Set & Centroid</h4>
          <p className="text-xs text-slate-400">Max-clipped rule output defuzzified via Center of Gravity</p>
        </div>
        <span className="px-2.5 py-1 rounded bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 font-mono text-xs">
          Centroid = {centroid.toFixed(2)} / 100
        </span>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={curve} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="aggFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.55} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis dataKey="x" stroke="#64748b" tick={{ fontSize: 10 }} />
            <YAxis domain={[0, 1]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0b1426',
                border: '1px solid rgba(99,102,241,0.35)',
                borderRadius: '8px',
                fontSize: '11px',
              }}
            />
            <Area
              type="monotone"
              dataKey="membership"
              name="Aggregated μ(z)"
              stroke="#818cf8"
              strokeWidth={2}
              fill="url(#aggFill)"
            />
            <ReferenceLine
              x={Math.round(centroid / 2) * 2}
              stroke="#22d3ee"
              strokeWidth={2}
              strokeDasharray="4 2"
              label={{ value: `COG ${centroid.toFixed(1)}`, fill: '#22d3ee', fontSize: 11, position: 'top' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
