import React, { useState } from 'react';
import { Bell, CheckCircle2, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import type { AlertItem, RiskLevelMeta } from '../types';

interface AlertsPageProps {
  alerts: AlertItem[];
  riskLevels: RiskLevelMeta[];
  onRefresh: () => void;
}

export const AlertsPage: React.FC<AlertsPageProps> = ({ alerts, riskLevels, onRefresh }) => {
  const [filterLevel, setFilterLevel] = useState<string>('ALL');
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  const handleAck = async (id: number) => {
    await api.acknowledgeAlert(id, 'Duty Operator');
    onRefresh();
  };

  const filtered = alerts.filter((a) => (filterLevel === 'ALL' ? true : a.risk_level === filterLevel));

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-orange-400" /> Intelligent Early Warning & Alert Management
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Automated threshold alerting, response matrices, acknowledgement tracking & browser notifications (prototype).
          </p>
        </div>

        <button
          onClick={requestNotifications}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 cursor-pointer"
        >
          Browser Notifications: {notifStatus.toUpperCase()}
        </button>
      </div>

      {/* 4-Tier Risk Protocol Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {riskLevels.map((r) => (
          <div
            key={r.level}
            className="glass-panel rounded-xl p-4 border-t-4 space-y-2"
            style={{ borderTopColor: r.color }}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm" style={{ color: r.color }}>
                {r.level} – {r.label}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {r.min_score}–{r.max_score}
              </span>
            </div>
            <p className="text-xs text-slate-300">{r.description}</p>
            <div className="text-[11px] text-slate-400">
              <strong className="text-slate-200">Admin Response:</strong> {r.admin_response}
            </div>
          </div>
        ))}
      </div>

      {/* Alert History */}
      <div className="glass-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-100">Alert History ({filtered.length})</h3>
          <div className="flex gap-1.5 text-xs">
            {['ALL', 'RED', 'ORANGE', 'YELLOW'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setFilterLevel(lvl)}
                className={`px-3 py-1 rounded-lg border cursor-pointer ${
                  filterLevel === lvl
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="text-xs text-slate-400 py-6 text-center">
            No alerts matching filter yet. Switch a station to Heavy Rain or Extreme Storm in Live Monitoring to trigger automatic alerts.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {filtered.map((a) => (
              <div
                key={a.id}
                className="rounded-xl p-4 bg-slate-900/75 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold ${
                        a.risk_level === 'RED'
                          ? 'bg-red-500/20 text-red-300'
                          : a.risk_level === 'ORANGE'
                          ? 'bg-orange-500/20 text-orange-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {a.risk_level} ({a.hybrid_risk.toFixed(1)})
                    </span>
                    <span className="font-semibold text-white">
                      {a.station_id} · {a.station_name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {new Date(a.timestamp).toLocaleString()}
                    </span>
                    {a.is_simulated && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-cyan-300">
                        SIMULATED
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-200 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    {a.warning_message}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    ANN: {a.ann_risk.toFixed(1)} | Fuzzy: {a.fuzzy_risk.toFixed(1)} | Action: {a.recommended_action}
                  </p>
                </div>

                <div className="shrink-0">
                  {a.acknowledged ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-mono px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ack by {a.acknowledged_by}
                    </span>
                  ) : (
                    <button
                      onClick={() => handleAck(a.id)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition cursor-pointer"
                    >
                      Acknowledge Alert
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
