import React, { useEffect, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

export const HistoricalAnalyticsPage: React.FC = () => {
  const [stationFilter, setStationFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [readings, setReadings] = useState<any[]>([]);

  const load = () => {
    api.getHistory(stationFilter, riskFilter, 120).then((res) => setReadings(res.readings));
  };

  useEffect(() => {
    load();
  }, [stationFilter, riskFilter]);

  const chartData = readings.map((r, i) => ({
    idx: i + 1,
    time: r.timestamp ? new Date(r.timestamp).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }) : `#${i}`,
    hybrid_risk: r.hybrid_risk,
    ann_risk: r.ann_risk,
    fuzzy_risk: r.fuzzy_risk,
    rainfall_intensity: r.rainfall_intensity,
    pore_water_pressure: r.pore_water_pressure,
  }));

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" /> Historical Telemetry & Prediction Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            SQLite-persisted simulated telemetry logs, multi-model divergence history, and CSV export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
          >
            <option value="ALL">All Stations</option>
            <option value="ST-01">ST-01 (Munnar)</option>
            <option value="ST-02">ST-02 (Joshimath)</option>
            <option value="ST-03">ST-03 (Kullu)</option>
            <option value="ST-04">ST-04 (Darjeeling)</option>
            <option value="ST-05">ST-05 (Mahabaleshwar)</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="GREEN">GREEN</option>
            <option value="YELLOW">YELLOW</option>
            <option value="ORANGE">ORANGE</option>
            <option value="RED">RED</option>
          </select>

          <a
            href={`/api/history/export.csv?station_id=${stationFilter}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-200"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-100 mb-3">Historical Risk Trajectory ({readings.length} records)</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Line type="monotone" dataKey="hybrid_risk" name="Hybrid Risk" stroke="#22d3ee" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="ann_risk" name="ANN Risk" stroke="#38bdf8" dot={false} />
              <Line type="monotone" dataKey="fuzzy_risk" name="Fuzzy Risk" stroke="#818cf8" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-slate-100 mb-3">Recent Persisted Telemetry Log</h3>
        <table className="w-full text-left text-xs font-mono">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Station</th>
              <th className="py-2 pr-3">Rain</th>
              <th className="py-2 pr-3">Moist</th>
              <th className="py-2 pr-3">PWP</th>
              <th className="py-2 pr-3">ANN</th>
              <th className="py-2 pr-3">Fuzzy</th>
              <th className="py-2 pr-3">Hybrid</th>
              <th className="py-2 pr-3">Tier</th>
              <th className="py-2">Sensor Health</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {readings.slice(-25).reverse().map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-3 text-cyan-300">{r.station_id}</td>
                <td className="py-2 pr-3">{r.rainfall_intensity ?? 'NULL'}</td>
                <td className="py-2 pr-3">{r.soil_moisture ?? 'NULL'}</td>
                <td className="py-2 pr-3">{r.pore_water_pressure ?? 'NULL'}</td>
                <td className="py-2 pr-3">{r.ann_risk.toFixed(1)}</td>
                <td className="py-2 pr-3">{r.fuzzy_risk.toFixed(1)}</td>
                <td className="py-2 pr-3 font-bold text-white">{r.hybrid_risk.toFixed(1)}</td>
                <td className="py-2 pr-3">{r.risk_level}</td>
                <td className="py-2 text-slate-400">{r.sensor_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
