import React, { useState } from 'react';
import {
  AlertCircle,
  Cpu,
  Download,
  Pause,
  Play,
  Radio,
  SkipForward,
  Wifi,
  Wrench,
} from 'lucide-react';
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
import type { StationSnapshot } from '../types';

interface LiveMonitoringPageProps {
  stations: StationSnapshot[];
  selectedStationId: string;
  onSelectStation: (id: string) => void;
  simulatorRunning: boolean;
  intervalSeconds: number;
  onRefresh: () => void;
}

const SENSOR_LABELS: Record<string, { name: string; unit: string }> = {
  rainfall_intensity: { name: 'Rainfall Intensity', unit: 'mm/hr' },
  cumulative_rainfall: { name: 'Cumulative Rainfall (72h)', unit: 'mm' },
  soil_moisture: { name: 'Soil Moisture', unit: '%' },
  ground_vibration: { name: 'Ground Vibration', unit: 'mm/s' },
  slope_angle: { name: 'Slope Inclination', unit: 'deg' },
  soil_saturation: { name: 'Soil Saturation', unit: '%' },
  temperature: { name: 'Ambient Temperature', unit: '°C' },
  pore_water_pressure: { name: 'Pore Water Pressure', unit: 'kPa' },
};

export const LiveMonitoringPage: React.FC<LiveMonitoringPageProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  simulatorRunning,
  intervalSeconds,
  onRefresh,
}) => {
  const [busy, setBusy] = useState(false);
  const current = stations.find((s) => s.station.station_id === selectedStationId) || stations[0];
  if (!current) return null;

  const handleControl = async (action: 'start' | 'pause' | 'step') => {
    setBusy(true);
    try {
      await api.controlMonitoring(action);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleInterval = async (sec: number) => {
    await api.updateConfig(undefined, sec);
    onRefresh();
  };

  const handleRegime = async (regime: string) => {
    await api.setStationRegime(current.station.station_id, regime);
    onRefresh();
  };

  const handleFault = async (faultMode: string) => {
    await api.simulateFault(current.station.station_id, faultMode);
    onRefresh();
  };

  const chartData = (current.trend || []).map((t) => ({
    ...t,
    time: new Date(t.timestamp).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
  }));

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-bold text-white">Real-Time IoT Sensor Monitoring (SIMULATED)</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Continuous synthetic geotechnical telemetry with missing-data detection, anomaly triggers & fault simulation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            disabled={busy}
            onClick={() => handleControl(simulatorRunning ? 'pause' : 'start')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              simulatorRunning
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
                : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            {simulatorRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {simulatorRunning ? 'Pause Stream' : 'Start Stream'}
          </button>

          <button
            disabled={busy}
            onClick={() => handleControl('step')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 hover:bg-cyan-500/25 transition cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" /> Step Tick
          </button>

          <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs">
            <span className="text-slate-400">Interval:</span>
            {[2, 3, 5, 10].map((sec) => (
              <button
                key={sec}
                onClick={() => handleInterval(sec)}
                className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                  Math.round(intervalSeconds) === sec
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          <a
            href={`/api/history/export.csv?station_id=${current.station.station_id}`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400/50 transition"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>
        </div>
      </div>

      {/* Station Tabs + Regime + Fault Injection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-panel rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {stations.map((s) => (
                <button
                  key={s.station.station_id}
                  onClick={() => onSelectStation(s.station.station_id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                    s.station.station_id === current.station.station_id
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400'
                  }`}
                >
                  {s.station.station_id} · {s.overall_sensor_status}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
              SIMULATED NODE
            </span>
          </div>

          {/* 8 Live Sensor Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(SENSOR_LABELS).map(([key, meta]) => {
              const val = current.inputs[key as keyof typeof current.inputs];
              const health = current.sensor_health[key] || 'NOMINAL';
              const isAlert = health !== 'NOMINAL';
              return (
                <div
                  key={key}
                  className={`rounded-xl p-3 border ${
                    health === 'MISSING'
                      ? 'bg-amber-950/30 border-amber-500/40'
                      : isAlert
                      ? 'bg-red-950/30 border-red-500/40'
                      : 'bg-slate-900/60 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] text-slate-400 truncate">{meta.name}</span>
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.2 rounded ${
                        health === 'NOMINAL'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-orange-500/20 text-orange-300'
                      }`}
                    >
                      {health}
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-lg font-bold text-white">
                    {val === null || val === undefined ? 'NULL' : val.toFixed(key === 'ground_vibration' ? 2 : 1)}
                    <span className="text-xs font-normal text-slate-400 ml-1">{meta.unit}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Sensor Trend */}
          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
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
                <Line type="monotone" dataKey="rainfall_intensity" name="Rainfall (mm/hr)" stroke="#3b82f6" dot={false} />
                <Line type="monotone" dataKey="soil_moisture" name="Soil Moisture (%)" stroke="#14b8a6" dot={false} />
                <Line type="monotone" dataKey="pore_water_pressure" name="Pore Pressure (kPa)" stroke="#f59e0b" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Fault & Weather Simulation Controls + Diagnostics */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
              <Wrench className="w-4 h-4" /> Weather & Fault Injection ({current.station.station_id})
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1.5">Simulated Weather Regime</label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'normal', label: 'Normal' },
                  { id: 'moderate', label: 'Moderate Rain' },
                  { id: 'heavy_rain', label: 'Heavy Rain' },
                  { id: 'extreme_storm', label: 'Extreme Storm' },
                ].map((r) => (
                  <button
                    key={r.id}
                    onClick={() => handleRegime(r.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      current.station.regime === r.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-semibold'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1.5">Sensor Failure / Anomaly Simulation</label>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { id: 'none', label: 'Nominal (Clear Faults)' },
                  { id: 'missing_pore_pressure', label: 'Fail Piezometer (Missing Pore Pressure)' },
                  { id: 'missing_moisture', label: 'Fail Capacitive Probe (Missing Moisture)' },
                  { id: 'vibration_spike', label: 'Inject Geophone Tremor Spike' },
                  { id: 'rain_sensor_stuck', label: 'Tipping Bucket Stuck at 0.0' },
                  { id: 'packet_dropout', label: 'Simulate Multi-Sensor Packet Dropout' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleFault(f.id)}
                    className={`text-left px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      current.station.fault_mode === f.id
                        ? 'bg-orange-500/20 border-orange-400/60 text-orange-200 font-semibold'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertCircle className="w-4 h-4" /> Telemetry Diagnostics
            </div>
            {current.anomalies.length === 0 ? (
              <p className="text-xs text-emerald-400">All 8 simulated channels operating within nominal bounds.</p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {current.anomalies.map((a, i) => (
                  <div key={i} className="rounded-lg bg-slate-900/80 border border-amber-500/30 p-2 text-[11px]">
                    <div className="font-mono text-amber-300 font-semibold">
                      {a.type} · {a.sensor}
                    </div>
                    <div className="text-slate-300">{a.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-panel rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>ESP32 / Arduino / MQTT Ready</span>
              <Wifi className="w-3.5 h-3.5 text-emerald-400 ml-auto" />
            </div>
            <p className="text-[11px] text-slate-400">
              Hardware gateways can stream live readings directly to{' '}
              <code className="text-cyan-300">POST /api/iot/ingest</code> using the unified telemetry schema without altering the AI core.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
