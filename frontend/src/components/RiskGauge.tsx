import React from 'react';
import type { RiskLevel } from '../types';

interface RiskGaugeProps {
  score: number;
  level: RiskLevel;
  label: string;
  annScore?: number;
  fuzzyScore?: number;
  size?: 'sm' | 'lg';
}

const LEVEL_COLORS: Record<RiskLevel, string> = {
  GREEN: '#10b981',
  YELLOW: '#f59e0b',
  ORANGE: '#f97316',
  RED: '#ef4444',
};

export const RiskGauge: React.FC<RiskGaugeProps> = ({
  score,
  level,
  label,
  annScore,
  fuzzyScore,
  size = 'lg',
}) => {
  const clamped = Math.max(0, Math.min(100, score));
  const color = LEVEL_COLORS[level] || '#06b6d4';

  // Semicircle arc math: center (130, 120), radius 96
  const r = 96;
  const cx = 130;
  const cy = 120;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);

  // Needle angle: -180 deg (left, 0) to 0 deg (right, 100)
  const angleRad = Math.PI * (1 - clamped / 100);
  const needleX = cx + (r - 18) * Math.cos(angleRad);
  const needleY = cy - (r - 18) * Math.sin(angleRad);

  const widthClass = size === 'lg' ? 'w-full max-w-[300px]' : 'w-full max-w-[220px]';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 260 155" className={widthClass}>
        <defs>
          <linearGradient id="riskZoneGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="35%" stopColor="#f59e0b" />
            <stop offset="70%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
          <filter id="glowGauge" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background Track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="rgba(30, 41, 59, 0.85)"
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Subtle Zone Reference Ring */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="url(#riskZoneGrad)"
          strokeOpacity="0.22"
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Active Animated Value Arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          filter="url(#glowGauge)"
          style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke 400ms ease' }}
        />

        {/* Tick labels */}
        <text x="26" y="138" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">0</text>
        <text x="58" y="48" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">30</text>
        <text x="124" y="16" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">55</text>
        <text x="195" y="48" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">78</text>
        <text x="224" y="138" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">100</text>

        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleX}
          y2={needleY}
          stroke="#f8fafc"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{ transition: 'all 650ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        <circle cx={cx} cy={cy} r="6" fill={color} stroke="#0f172a" strokeWidth="2" />

        {/* Score Readout */}
        <text
          x={cx}
          y={cy - 22}
          textAnchor="middle"
          fill="#f8fafc"
          fontSize="32"
          fontWeight="800"
          fontFamily="JetBrains Mono"
        >
          {clamped.toFixed(1)}
        </text>
        <text
          x={cx}
          y={cy + 24}
          textAnchor="middle"
          fill={color}
          fontSize="12"
          fontWeight="700"
          letterSpacing="1.2"
        >
          {level} · {label}
        </text>
      </svg>

      {annScore !== undefined && fuzzyScore !== undefined && (
        <div className="mt-1 flex items-center gap-4 text-xs font-mono text-slate-400">
          <span>
            ANN: <strong className="text-cyan-400">{annScore.toFixed(1)}</strong>
          </span>
          <span className="text-slate-600">|</span>
          <span>
            Fuzzy: <strong className="text-indigo-400">{fuzzyScore.toFixed(1)}</strong>
          </span>
        </div>
      )}
    </div>
  );
};
