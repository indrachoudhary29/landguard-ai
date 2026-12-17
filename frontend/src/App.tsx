import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api/client';
import { Layout, type NavTab } from './components/Layout';
import { AboutPresentationPage } from './pages/AboutPresentationPage';
import { AlertsPage } from './pages/AlertsPage';
import { AnnInsightsPage } from './pages/AnnInsightsPage';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { DashboardPage } from './pages/DashboardPage';
import { DatasetExplorerPage } from './pages/DatasetExplorerPage';
import { FuzzyExplorerPage } from './pages/FuzzyExplorerPage';
import { HistoricalAnalyticsPage } from './pages/HistoricalAnalyticsPage';
import { HybridPredictionPage } from './pages/HybridPredictionPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { ResearchMethodologyPage } from './pages/ResearchMethodologyPage';
import { RiskMapPage } from './pages/RiskMapPage';
import type { AlertItem, RiskLevelMeta, StationSnapshot } from './types';

const RISK_ORDER: Record<string, number> = { GREEN: 0, YELLOW: 1, ORANGE: 2, RED: 3 };

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const param = new URLSearchParams(window.location.search).get('tab') as NavTab | null;
    return param || 'dashboard';
  });
  const [stations, setStations] = useState<StationSnapshot[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>('ST-02');
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [riskLevels, setRiskLevels] = useState<RiskLevelMeta[]>([]);
  const [alpha, setAlpha] = useState<number>(0.6);
  const [simulatorRunning, setSimulatorRunning] = useState<boolean>(true);
  const [intervalSeconds, setIntervalSeconds] = useState<number>(3.0);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const notifiedIds = useRef<Set<number>>(new Set());

  const fetchAll = useCallback(async () => {
    try {
      const [ov, al] = await Promise.all([api.getOverview(), api.getAlerts()]);
      setStations(ov.stations);
      setAlpha(ov.alpha);
      setSimulatorRunning(ov.simulator_running);
      setIntervalSeconds(ov.interval_seconds);
      setRiskLevels(ov.risk_levels);
      setAlerts(al.alerts);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Unable to reach LANDGUARD AI backend');
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // WebSocket live stream with automatic fallback polling
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/live`;
    let ws: WebSocket | null = null;
    let pollTimer: number | null = null;

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.stations && msg.type !== 'telemetry_tick') {
            setStations(msg.stations);
            setAlpha(msg.alpha ?? 0.6);
            setSimulatorRunning(Boolean(msg.simulator_running));
            setIntervalSeconds(msg.interval_seconds ?? 3);
          } else if (msg.type === 'telemetry_tick') {
            setSimulatorRunning(Boolean(msg.is_running));
            setIntervalSeconds(msg.interval_seconds ?? 3);
            setAlpha(msg.alpha ?? 0.6);
            setStations((prev) => {
              const prevMap = new Map(prev.map((s) => [s.station.station_id, s]));
              return msg.stations.map((incoming: StationSnapshot) => {
                const old = prevMap.get(incoming.station.station_id);
                const oldTrend = old?.trend || [];
                const nextPt = {
                  timestamp: incoming.timestamp,
                  hybrid_risk: incoming.prediction.hybrid_risk,
                  ann_risk: incoming.prediction.ann_risk,
                  fuzzy_risk: incoming.prediction.fuzzy_risk,
                  rainfall_intensity: incoming.inputs.rainfall_intensity,
                  soil_moisture: incoming.inputs.soil_moisture,
                  pore_water_pressure: incoming.inputs.pore_water_pressure,
                };
                return {
                  ...incoming,
                  trend: [...oldTrend, nextPt].slice(-25),
                };
              });
            });
            if (msg.new_alerts && msg.new_alerts.length > 0) {
              api.getAlerts().then((al) => setAlerts(al.alerts));
              msg.new_alerts.forEach((na: AlertItem) => {
                if (
                  typeof Notification !== 'undefined' &&
                  Notification.permission === 'granted' &&
                  !notifiedIds.current.has(na.id)
                ) {
                  notifiedIds.current.add(na.id);
                  new Notification(`LANDGUARD AI ${na.risk_level} ALERT (${na.station_id})`, {
                    body: na.warning_message,
                  });
                }
              });
            }
          }
        } catch {
          // ignore malformed messages
        }
      };
    } catch {
      setWsConnected(false);
    }

    pollTimer = window.setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        fetchAll();
      }
    }, 5000);

    return () => {
      if (ws) ws.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [fetchAll]);

  const handleAlphaChange = async (newAlpha: number) => {
    setAlpha(newAlpha);
    await api.updateConfig(newAlpha);
    fetchAll();
  };

  const highestRiskLevel = stations.reduce((best, s) => {
    const lvl = s.prediction.risk_level;
    return (RISK_ORDER[lvl] ?? 0) > (RISK_ORDER[best] ?? 0) ? lvl : best;
  }, 'GREEN');

  const unacknowledgedAlerts = alerts.filter((a) => !a.acknowledged).length;

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      simulatorRunning={simulatorRunning}
      unacknowledgedAlerts={unacknowledgedAlerts}
      highestRiskLevel={highestRiskLevel}
      wsConnected={wsConnected}
    >
      {error && (
        <div className="mb-4 rounded-xl bg-red-500/15 border border-red-500/40 px-4 py-3 text-xs text-red-200 flex items-center justify-between">
          <span>Backend Connection Notice: {error}</span>
          <button onClick={fetchAll} className="underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {stations.length === 0 && !error ? (
        <div className="glass-panel rounded-xl p-8 text-center text-sm text-slate-300">
          Initializing LANDGUARD AI Hybrid Neuro-Fuzzy Engine & Telemetry Stream...
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <DashboardPage
              stations={stations}
              selectedStationId={selectedStationId}
              onSelectStation={setSelectedStationId}
              alerts={alerts}
              alpha={alpha}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'live' && (
            <LiveMonitoringPage
              stations={stations}
              selectedStationId={selectedStationId}
              onSelectStation={setSelectedStationId}
              simulatorRunning={simulatorRunning}
              intervalSeconds={intervalSeconds}
              onRefresh={fetchAll}
            />
          )}
          {activeTab === 'predict' && (
            <HybridPredictionPage defaultAlpha={alpha} onAlphaChange={handleAlphaChange} />
          )}
          {activeTab === 'fuzzy' && <FuzzyExplorerPage />}
          {activeTab === 'ann' && <AnnInsightsPage />}
          {activeTab === 'map' && (
            <RiskMapPage
              stations={stations}
              selectedStationId={selectedStationId}
              onSelectStation={setSelectedStationId}
            />
          )}
          {activeTab === 'alerts' && (
            <AlertsPage alerts={alerts} riskLevels={riskLevels} onRefresh={fetchAll} />
          )}
          {activeTab === 'history' && <HistoricalAnalyticsPage />}
          {activeTab === 'dataset' && <DatasetExplorerPage />}
          {activeTab === 'architecture' && <ArchitecturePage />}
          {activeTab === 'research' && <ResearchMethodologyPage />}
          {activeTab === 'about' && <AboutPresentationPage />}
        </>
      )}
    </Layout>
  );
}

export default App;
