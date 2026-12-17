import React from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  CloudRain,
  Droplets,
  Gauge,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AlertItem, StationSnapshot } from '../types';
import { RiskGauge } from '../components/RiskGauge';
import { StationMap } from '../components/StationMap';
import { XaiPanel } from '../components/XaiPanel';
import type { NavTab } from '../components/Layout';

interface DashboardPageProps {
  stations: StationSnapshot[];
  selectedStationId: string;
  onSelectStation: (id: string) => void;
  alerts: AlertItem[];
  alpha: number;
  onNavigate: (tab: NavTab) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  alerts,
  alpha,
  onNavigate,
}) => {
  const current = stations.find((s) => s.station.station_id === selectedStationId) || stations[0];
  if (!current) return null;

  const { prediction, inputs, station, trend = [] } = current;
  const unackAlerts = alerts.filter((a) => !a.acknowledged);
  const chartData = trend.map((pt) => ({
    ...pt,
    time: new Date(pt.timestamp).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
  }));

  const kpis = [
    {
      label: 'Hybrid Landslide Risk',
      value: `${prediction.hybrid_risk.toFixed(1)}`,
      sub: `${prediction.risk_level} · ${prediction.risk_label}`,
      icon: Gauge,
      accent: 'text-cyan-400',
    },
    {
      label: 'ANN Prediction',
      value: `${prediction.ann_risk.toFixed(1)}`,
      sub: `Confidence ${(prediction.ann.confidence * 100).toFixed(0)}%`,
      icon: Brain,
      accent: 'text-sky-400',
    },
    {
      label: 'Fuzzy Inference Score',
      value: `${prediction.fuzzy_risk.toFixed(1)}`,
      sub: `${prediction.fuzzy.active_rule_count} rules active`,
      icon: Layers,
      accent: 'text-indigo-400',
    },
    {
      label: 'Rainfall Intensity',
      value: inputs.rainfall_intensity !== null ? `${inputs.rainfall_intensity.toFixed(1)} mm/h` : 'MISSING',
      sub: `72h Cum: ${inputs.cumulative_rainfall?.toFixed(0) ?? 'N/A'} mm`,
      icon: CloudRain,
      accent: 'text-blue-400',
    },
    {
      label: 'Soil Moisture',
      value: inputs.soil_moisture !== null ? `${inputs.soil_moisture.toFixed(1)}%` : 'MISSING',
      sub: `Pore Press: ${inputs.pore_water_pressure?.toFixed(1) ?? 'N/A'} kPa`,
      icon: Droplets,
      accent: 'text-teal-400',
    },
    {
      label: 'Active Alerts',
      value: `${unackAlerts.length}`,
      sub: `${alerts.length} total logged`,
      icon: AlertTriangle,
      accent: unackAlerts.length > 0 ? 'text-orange-400' : 'text-emerald-400',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Station Selector Strip */}
      <div className="glass-panel rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase text-slate-400 mr-1">Monitoring Station:</span>
          {stations.map((st) => {
            const active = st.station.station_id === current.station.station_id;
            const badgeColor =
              st.prediction.risk_level === 'RED'
                ? 'bg-red-500'
                : st.prediction.risk_level === 'ORANGE'
                ? 'bg-orange-500'
                : st.prediction.risk_level === 'YELLOW'
                ? 'bg-amber-500'
                : 'bg-emerald-500';
            return (
              <button
                key={st.station.station_id}
                onClick={() => onSelectStation(st.station.station_id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${badgeColor}`} />
                <span className="font-mono">{st.station.station_id}</span>
                <span className="hidden sm:inline">{st.station.name.split('(')[0].trim()}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
          <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300">SIMULATED</span>
          <span>α = {alpha.toFixed(2)}</span>
          <span>Slope = {inputs.slope_angle?.toFixed(1) ?? 'N/A'}°</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="glass-panel rounded-xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{k.label}</span>
                <Icon className={`w-4 h-4 ${k.accent}`} />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-extrabold font-mono text-white">{k.value}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">{k.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gauge + Map + Warning Banner Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 glass-panel rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-semibold text-slate-100">Live Hybrid Risk Gauge</h3>
              <span className="text-[11px] font-mono text-cyan-400">{station.station_id}</span>
            </div>
            <p className="text-xs text-slate-400 mb-3">{station.name}</p>
          </div>

          <RiskGauge
            score={prediction.hybrid_risk}
            level={prediction.risk_level}
            label={prediction.risk_label}
            annScore={prediction.ann_risk}
            fuzzyScore={prediction.fuzzy_risk}
          />

          <div
            className="mt-4 rounded-lg p-3 border text-xs"
            style={{
              backgroundColor: `${prediction.risk_color}18`,
              borderColor: `${prediction.risk_color}55`,
            }}
          >
            <div className="font-semibold flex items-center gap-1.5" style={{ color: prediction.risk_color }}>
              <ShieldAlert className="w-3.5 h-3.5" /> {prediction.explanation.warning_message}
            </div>
            <p className="text-slate-300 mt-1 text-[11px]">{prediction.risk_description}</p>
          </div>
        </div>

        <div className="lg:col-span-8 glass-panel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Geospatial Sensor Network</h3>
              <p className="text-xs text-slate-400">
                Illustrative simulated landslide monitoring corridors — click a station marker to inspect
              </p>
            </div>
            <button
              onClick={() => onNavigate('map')}
              className="text-xs px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 transition cursor-pointer"
            >
              Expand Map
            </button>
          </div>
          <StationMap
            stations={stations}
            selectedStationId={current.station.station_id}
            onSelectStation={onSelectStation}
            heightClass="h-[310px]"
          />
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">ANN vs Fuzzy vs Hybrid Risk Probability</h3>
              <p className="text-xs text-slate-400">Live time-series comparison for {station.station_id}</p>
            </div>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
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
                <Line type="monotone" dataKey="hybrid_risk" name="Hybrid Score" stroke="#22d3ee" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="ann_risk" name="ANN Risk" stroke="#38bdf8" strokeWidth={1.6} strokeDasharray="4 2" dot={false} />
                <Line type="monotone" dataKey="fuzzy_risk" name="Fuzzy Risk" stroke="#818cf8" strokeWidth={1.6} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Hydrological Sensor Trend</h3>
              <p className="text-xs text-slate-400">Rainfall intensity (mm/hr) & Soil moisture (%)</p>
            </div>
            <CloudRain className="w-4 h-4 text-blue-400" />
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="moistGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1426',
                    border: '1px solid rgba(56,189,248,0.3)',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="rainfall_intensity" name="Rainfall (mm/hr)" stroke="#3b82f6" fill="url(#rainGrad)" />
                <Area type="monotone" dataKey="soil_moisture" name="Soil Moisture (%)" stroke="#14b8a6" fill="url(#moistGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Explainable AI Panel */}
      <XaiPanel prediction={prediction} />
    </div>
  );
};
