import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import type { StationSnapshot } from '../types';
import { StationMap } from '../components/StationMap';
import { RiskGauge } from '../components/RiskGauge';

interface RiskMapPageProps {
  stations: StationSnapshot[];
  selectedStationId: string;
  onSelectStation: (id: string) => void;
}

export const RiskMapPage: React.FC<RiskMapPageProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
}) => {
  const [showOverlay, setShowOverlay] = useState(true);
  const current = stations.find((s) => s.station.station_id === selectedStationId) || stations[0];

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-cyan-400" /> Interactive Geospatial Landslide Risk Map
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Illustrative simulated terrain corridors across landslide-prone Indian mountain belts (Leaflet + OpenStreetMap/CARTO).
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-700">
          <input
            type="checkbox"
            checked={showOverlay}
            onChange={(e) => setShowOverlay(e.target.checked)}
            className="accent-cyan-400"
          />
          Show Risk Radius Overlays
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-panel rounded-xl p-3">
          <StationMap
            stations={stations}
            selectedStationId={selectedStationId}
            onSelectStation={onSelectStation}
            heightClass="h-[520px]"
            showRiskOverlay={showOverlay}
          />
        </div>

        {current && (
          <div className="lg:col-span-4 glass-panel rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-cyan-400">{current.station.station_id}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  SIMULATED LOCATION
                </span>
              </div>
              <h3 className="text-base font-bold text-white mt-1">{current.station.name}</h3>
              <p className="text-xs text-slate-400">
                {current.station.region} · Elev {current.station.elevation_m} m · ({current.station.latitude.toFixed(3)}, {current.station.longitude.toFixed(3)})
              </p>
            </div>

            <RiskGauge
              score={current.prediction.hybrid_risk}
              level={current.prediction.risk_level}
              label={current.prediction.risk_label}
              annScore={current.prediction.ann_risk}
              fuzzyScore={current.prediction.fuzzy_risk}
              size="sm"
            />

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="glass-panel-subtle rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Rainfall</div>
                <div className="font-mono font-bold text-white">{current.inputs.rainfall_intensity ?? 'N/A'} mm/h</div>
              </div>
              <div className="glass-panel-subtle rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Soil Moisture</div>
                <div className="font-mono font-bold text-white">{current.inputs.soil_moisture ?? 'N/A'}%</div>
              </div>
              <div className="glass-panel-subtle rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Slope Angle</div>
                <div className="font-mono font-bold text-white">{current.inputs.slope_angle ?? 'N/A'}°</div>
              </div>
              <div className="glass-panel-subtle rounded-lg p-2.5">
                <div className="text-slate-400 text-[11px]">Pore Pressure</div>
                <div className="font-mono font-bold text-white">{current.inputs.pore_water_pressure ?? 'N/A'} kPa</div>
              </div>
            </div>

            <div className="text-xs text-slate-300 bg-slate-900/75 rounded-lg p-3 border border-slate-800">
              <div className="font-semibold text-cyan-300 mb-1">Recent Station Trend</div>
              <div className="flex items-end gap-1 h-14">
                {(current.trend || []).slice(-16).map((pt, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t bg-cyan-500/70"
                    style={{ height: `${Math.max(8, pt.hybrid_risk)}%` }}
                    title={`${pt.hybrid_risk.toFixed(1)}`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
