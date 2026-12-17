import React from 'react';
import { FileText } from 'lucide-react';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';

export const ArchitecturePage: React.FC = () => {
  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-cyan-400" /> Interactive System Architecture & Hardware Integration Blueprint
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Click any pipeline stage below to inspect internal data contracts, soft-computing algorithms, and persistence design.
        </p>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <ArchitectureDiagram />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-cyan-300">Future ESP32 / Arduino / MQTT Ingestion Contract</h3>
          <p className="text-xs text-slate-300">
            Physical sensor nodes publish JSON payloads over MQTT or HTTP to <code className="text-cyan-300">POST /api/iot/ingest</code>:
          </p>
          <pre className="text-[11px] font-mono bg-slate-950/90 border border-slate-800 rounded-lg p-3 overflow-x-auto text-slate-200">
{`{
  "device_id": "ESP32-NODE-01",
  "station_id": "ST-01",
  "firmware_version": "esp32-v1",
  "rssi_dbm": -64,
  "battery_pct": 94.5,
  "telemetry": {
    "rainfall_intensity": 42.5,
    "cumulative_rainfall": 148.0,
    "soil_moisture": 72.1,
    "ground_vibration": 1.85,
    "slope_angle": 35.5,
    "soil_saturation": 74.0,
    "temperature": 18.2,
    "pore_water_pressure": 61.4
  }
}`}
          </pre>
        </div>

        <div className="glass-panel rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-indigo-300">Technology Stack & Database Migration Path</h3>
          <ul className="list-disc list-inside text-xs text-slate-300 space-y-1.5">
            <li><strong>Frontend:</strong> React 18, TypeScript, Tailwind CSS v4, Recharts, Leaflet, Lucide Icons.</li>
            <li><strong>Backend API:</strong> FastAPI + Uvicorn + WebSockets (<code className="text-cyan-300">/ws/live</code>) for low-latency telemetry streaming.</li>
            <li><strong>ML & Soft Computing:</strong> PyTorch MLP (with MC Dropout & Autograd XAI) + Custom Mamdani Fuzzy Engine (Centroid Defuzzification).</li>
            <li><strong>Persistence:</strong> SQLAlchemy ORM backed by SQLite locally; migrate to PostgreSQL/TimescaleDB by updating <code className="text-cyan-300">DATABASE_URL</code> in <code className="text-cyan-300">.env</code>.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
