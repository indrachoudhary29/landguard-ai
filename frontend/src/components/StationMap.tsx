import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { StationSnapshot } from '../types';

interface StationMapProps {
  stations: StationSnapshot[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  heightClass?: string;
  showRiskOverlay?: boolean;
}

const RISK_HEX: Record<string, string> = {
  GREEN: '#10b981',
  YELLOW: '#f59e0b',
  ORANGE: '#f97316',
  RED: '#ef4444',
};

export const StationMap: React.FC<StationMapProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  heightClass = 'h-[380px]',
  showRiskOverlay = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [22.0, 79.5],
      zoom: 5,
      zoomControl: true,
    });

    const transparentPixel =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO | Illustrative Simulated Stations',
      maxZoom: 18,
      errorTileUrl: transparentPixel,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    stations.forEach((st) => {
      const { latitude, longitude, station_id, name, region, elevation_m } = st.station;
      const riskColor = RISK_HEX[st.prediction.risk_level] || '#06b6d4';
      const isSelected = station_id === selectedStationId;

      if (showRiskOverlay) {
        L.circle([latitude, longitude], {
          radius: 45000 + st.prediction.hybrid_risk * 600,
          color: riskColor,
          weight: isSelected ? 2 : 1,
          opacity: isSelected ? 0.85 : 0.45,
          fillColor: riskColor,
          fillOpacity: isSelected ? 0.24 : 0.14,
        }).addTo(group);
      }

      const marker = L.circleMarker([latitude, longitude], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? '#ffffff' : riskColor,
        weight: isSelected ? 2.5 : 2,
        fillColor: riskColor,
        fillOpacity: 0.92,
      });

      marker.bindTooltip(
        `<div style="font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;color:#f8fafc">${station_id} · ${st.prediction.hybrid_risk.toFixed(0)}</div>`,
        { permanent: true, direction: 'right', offset: [8, 0] }
      );

      marker.bindPopup(
        `<div style="min-width:210px">
          <div style="font-weight:700;font-size:13px;color:#38bdf8">${station_id} · ${name}</div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:6px">${region} · Elev ${elevation_m}m (SIMULATED)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:12px">
            <span>Hybrid Risk:</span><b>${st.prediction.hybrid_risk.toFixed(1)} (${st.prediction.risk_level})</b>
            <span>ANN Score:</span><span>${st.prediction.ann_risk.toFixed(1)}</span>
            <span>Fuzzy Score:</span><span>${st.prediction.fuzzy_risk.toFixed(1)}</span>
            <span>Rain:</span><span>${st.inputs.rainfall_intensity ?? 'N/A'} mm/hr</span>
            <span>Moisture:</span><span>${st.inputs.soil_moisture ?? 'N/A'}%</span>
            <span>Slope:</span><span>${st.inputs.slope_angle ?? 'N/A'}°</span>
          </div>
        </div>`
      );

      marker.on('click', () => {
        onSelectStation(station_id);
      });

      marker.addTo(group);
    });
  }, [stations, selectedStationId, showRiskOverlay, onSelectStation]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-cyan-500/20">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="absolute bottom-2 left-2 z-[400] bg-slate-950/85 backdrop-blur-md border border-slate-700/70 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 flex items-center gap-3">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Low</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Moderate</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" /> High</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Critical</span>
        <span className="text-cyan-400 font-mono border-l border-slate-700 pl-2">SIMULATED LOCATIONS</span>
      </div>
    </div>
  );
};
