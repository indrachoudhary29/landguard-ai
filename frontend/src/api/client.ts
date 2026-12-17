import type {
  AlertItem,
  FuzzyPrediction,
  HybridPrediction,
  OverviewResponse,
  SensorInputs,
} from '../types';

const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getHealth: () => request<any>('/health'),
  getOverview: () => request<OverviewResponse>('/overview'),
  predict: (inputs: SensorInputs, alpha?: number, station_id?: string, source = 'manual_whatif') =>
    request<HybridPrediction>('/predict', {
      method: 'POST',
      body: JSON.stringify({ inputs, alpha, station_id, source }),
    }),
  compareScenarios: (slope_angle: number, alpha?: number) =>
    request<{ alpha: number; slope_angle: number; scenarios: { scenario: string; inputs: SensorInputs; prediction: HybridPrediction }[] }>(
      '/predict/scenarios',
      {
        method: 'POST',
        body: JSON.stringify({ slope_angle, alpha }),
      }
    ),
  getFuzzyDefinitions: () => request<any>('/fuzzy/definitions'),
  inferFuzzy: (inputs: SensorInputs) =>
    request<FuzzyPrediction>('/fuzzy/infer', {
      method: 'POST',
      body: JSON.stringify(inputs),
    }),
  getAnnInsights: () => request<any>('/ann/insights'),
  getEvaluation: () => request<any>('/evaluation'),
  updateConfig: (alpha?: number, interval_seconds?: number) =>
    request<{ alpha: number; interval_seconds: number }>('/config', {
      method: 'POST',
      body: JSON.stringify({ alpha, interval_seconds }),
    }),
  controlMonitoring: (action: 'start' | 'pause' | 'step', interval_seconds?: number) =>
    request<any>('/monitoring/control', {
      method: 'POST',
      body: JSON.stringify({ action, interval_seconds }),
    }),
  simulateFault: (station_id: string, fault_mode: string) =>
    request<any>('/monitoring/fault', {
      method: 'POST',
      body: JSON.stringify({ station_id, fault_mode }),
    }),
  setStationRegime: (station_id: string, regime: string) =>
    request<any>('/monitoring/regime', {
      method: 'POST',
      body: JSON.stringify({ station_id, regime }),
    }),
  getAlerts: (level?: string, acknowledged?: boolean) => {
    const params = new URLSearchParams();
    if (level && level !== 'ALL') params.set('level', level);
    if (acknowledged !== undefined) params.set('acknowledged', String(acknowledged));
    const q = params.toString();
    return request<{ alerts: AlertItem[] }>(`/alerts${q ? `?${q}` : ''}`);
  },
  acknowledgeAlert: (id: number, acknowledged_by = 'Command Operator') =>
    request<any>(`/alerts/${id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ acknowledged_by }),
    }),
  getHistory: (station_id?: string, risk_level?: string, limit = 150) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (station_id) params.set('station_id', station_id);
    if (risk_level) params.set('risk_level', risk_level);
    return request<{ count: number; readings: any[] }>(`/history?${params.toString()}`);
  },
  getDatasetSummary: (limit = 50, offset = 0, label_filter?: number) => {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (label_filter === 0 || label_filter === 1) params.set('label_filter', String(label_filter));
    return request<any>(`/dataset/summary?${params.toString()}`);
  },
};
