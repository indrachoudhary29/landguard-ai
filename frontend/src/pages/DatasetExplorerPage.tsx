import React, { useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import { api } from '../api/client';

export const DatasetExplorerPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [labelFilter, setLabelFilter] = useState<number | undefined>(undefined);

  useEffect(() => {
    api.getDatasetSummary(40, 0, labelFilter).then(setData);
  }, [labelFilter]);

  if (!data) {
    return <div className="glass-panel rounded-xl p-6 text-sm text-slate-300">Loading Dataset Explorer...</div>;
  }

  const { metadata, feature_statistics, rows } = data;

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" /> {metadata.name}
          </h2>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
            SYNTHETIC DEMONSTRATION DATASET
          </span>
        </div>
        <p className="text-xs text-slate-300">{metadata.description}</p>
        <div className="flex flex-wrap gap-4 pt-2 text-xs font-mono text-slate-400">
          <span>Samples: <strong className="text-white">{metadata.n_samples}</strong></span>
          <span>Spatial Clusters: <strong className="text-white">{metadata.n_clusters}</strong></span>
          <span>Storm Episodes: <strong className="text-white">{metadata.n_events}</strong></span>
          <span>Positive Event Rate: <strong className="text-cyan-300">{(metadata.positive_rate * 100).toFixed(2)}%</strong></span>
        </div>
      </div>

      {/* Feature Statistics */}
      <div className="glass-panel rounded-xl p-5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-slate-100 mb-3">Feature Distribution & Missingness Profile</h3>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Feature</th>
              <th className="py-2 pr-3">Unit</th>
              <th className="py-2 pr-3">Min</th>
              <th className="py-2 pr-3">Median</th>
              <th className="py-2 pr-3">Mean ± Std</th>
              <th className="py-2 pr-3">Max</th>
              <th className="py-2">Injected Missing %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono">
            {Object.entries(feature_statistics).map(([k, s]: [string, any]) => (
              <tr key={k}>
                <td className="py-2 pr-3 font-sans text-slate-200">{s.label}</td>
                <td className="py-2 pr-3 text-slate-400">{s.unit}</td>
                <td className="py-2 pr-3">{s.min}</td>
                <td className="py-2 pr-3">{s.median}</td>
                <td className="py-2 pr-3">{s.mean} ± {s.std}</td>
                <td className="py-2 pr-3">{s.max}</td>
                <td className="py-2 text-amber-300">{s.missing_pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sample Browser */}
      <div className="glass-panel rounded-xl p-5 space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">Dataset Sample Browser (Showing {rows.length} of {data.total_filtered})</h3>
          <div className="flex gap-1.5 text-xs">
            {[
              { label: 'All', val: undefined },
              { label: 'Stable (0)', val: 0 },
              { label: 'Landslide Trigger (1)', val: 1 },
            ].map((b) => (
              <button
                key={b.label}
                onClick={() => setLabelFilter(b.val)}
                className={`px-3 py-1 rounded-lg border cursor-pointer ${
                  labelFilter === b.val
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <table className="w-full text-left text-[11px] font-mono">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-2">Cluster</th>
              <th className="py-2 pr-2">Rain</th>
              <th className="py-2 pr-2">CumRain</th>
              <th className="py-2 pr-2">Moist</th>
              <th className="py-2 pr-2">Vib</th>
              <th className="py-2 pr-2">Slope</th>
              <th className="py-2 pr-2">Sat</th>
              <th className="py-2 pr-2">PWP</th>
              <th className="py-2">Event</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {rows.map((r: any, idx: number) => (
              <tr key={idx}>
                <td className="py-1.5 pr-2 text-cyan-300">C{r.cluster_id}</td>
                <td className="py-1.5 pr-2">{r.rainfall_intensity ?? 'NaN'}</td>
                <td className="py-1.5 pr-2">{r.cumulative_rainfall ?? 'NaN'}</td>
                <td className="py-1.5 pr-2">{r.soil_moisture ?? 'NaN'}</td>
                <td className="py-1.5 pr-2">{r.ground_vibration ?? 'NaN'}</td>
                <td className="py-1.5 pr-2">{r.slope_angle ?? 'NaN'}</td>
                <td className="py-1.5 pr-2">{r.soil_saturation ?? 'NaN'}</td>
                <td className="py-1.5 pr-2">{r.pore_water_pressure ?? 'NaN'}</td>
                <td className="py-1.5">
                  <span className={`px-1.5 py-0.5 rounded ${r.landslide_event === 1 ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                    {r.landslide_event}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
