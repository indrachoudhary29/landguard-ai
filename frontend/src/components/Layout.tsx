import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Cpu,
  Database,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Radio,
  ShieldAlert,
  Sliders,
  X,
} from 'lucide-react';

export type NavTab =
  | 'dashboard'
  | 'live'
  | 'predict'
  | 'fuzzy'
  | 'ann'
  | 'map'
  | 'alerts'
  | 'history'
  | 'dataset'
  | 'architecture'
  | 'research'
  | 'about';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  simulatorRunning: boolean;
  unacknowledgedAlerts: number;
  highestRiskLevel: string;
  wsConnected: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
  { id: 'live', label: 'Live Monitoring', icon: Radio },
  { id: 'predict', label: 'Hybrid AI & What-If', icon: Sliders },
  { id: 'fuzzy', label: 'Fuzzy Rule Explorer', icon: Layers },
  { id: 'ann', label: 'ANN Model Insights', icon: Cpu },
  { id: 'map', label: 'Landslide Risk Map', icon: MapIcon },
  { id: 'alerts', label: 'Alert Management', icon: Bell },
  { id: 'history', label: 'Historical Analytics', icon: BarChart3 },
  { id: 'dataset', label: 'Dataset Explorer', icon: Database },
  { id: 'architecture', label: 'System Architecture', icon: FileText },
  { id: 'research', label: 'Research & Methodology', icon: BookOpen },
  { id: 'about', label: 'Academic Presentation', icon: GraduationCap },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  simulatorRunning,
  unacknowledgedAlerts,
  highestRiskLevel,
  wsConnected,
  children,
}) => {
  const [now, setNow] = useState<string>(() => new Date().toLocaleString());
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date().toLocaleString()), 1000);
    return () => clearInterval(id);
  }, []);

  const emergencyActive = highestRiskLevel === 'RED' || highestRiskLevel === 'ORANGE';

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      {/* Top Command Header */}
      <header className="sticky top-0 z-30 border-b border-cyan-500/20 bg-[#050b18]/90 backdrop-blur-xl">
        <div className="px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <ShieldAlert className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-base text-white">LANDGUARD AI</span>
                <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
                  NEURO-FUZZY EWS PROTOTYPE
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Predict. Understand. Warn. Protect. — Hybrid Neuro-Fuzzy Landslide EWS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 text-xs">
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
              <span
                className={`w-2 h-2 rounded-full ${
                  simulatorRunning ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="font-mono text-slate-300">
                {simulatorRunning ? 'SIMULATION LIVE' : 'SIMULATION PAUSED'}
              </span>
            </div>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 font-mono text-slate-300">
              <Activity className={`w-3.5 h-3.5 ${wsConnected ? 'text-cyan-400' : 'text-amber-400'}`} />
              <span>{wsConnected ? 'WS HEALTHY' : 'POLLING FALLBACK'}</span>
            </div>

            <div className="hidden sm:block font-mono text-slate-400 text-[11px]">{now}</div>

            <button
              onClick={() => onSelectTab('alerts')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border transition cursor-pointer ${
                emergencyActive
                  ? 'bg-red-500/20 border-red-500/50 text-red-300 animate-pulse'
                  : unacknowledgedAlerts > 0
                  ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{highestRiskLevel}</span>
              {unacknowledgedAlerts > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-mono">
                  {unacknowledgedAlerts}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Prototype Academic Notice Strip */}
        <div className="px-4 lg:px-6 py-1 bg-slate-950/80 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-400 gap-2">
          <span>
            <strong className="text-cyan-400 font-mono">SIMULATED TELEMETRY MODE:</strong> Sensor streams & station coordinates are illustrative academic demonstrations — NOT an officially certified emergency warning service.
          </span>
          <span className="font-mono text-slate-500">Default Fusion Demo: α = 0.60 (Configurable)</span>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Sidebar */}
        <aside
          className={`${
            mobileOpen ? 'fixed inset-y-0 left-0 z-40 pt-20 bg-[#050b18]' : 'hidden lg:block'
          } w-60 shrink-0 border-r border-slate-800/80 p-3 space-y-1`}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 shadow-sm shadow-cyan-500/10'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'alerts' && unacknowledgedAlerts > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-500/80 text-white text-[10px] font-mono">
                    {unacknowledgedAlerts}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 lg:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
