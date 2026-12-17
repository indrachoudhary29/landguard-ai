import React from 'react';
import { Brain, Cpu, GitMerge, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import type { HybridPrediction } from '../types';

interface XaiPanelProps {
  prediction: HybridPrediction;
  compact?: boolean;
}

export const XaiPanel: React.FC<XaiPanelProps> = ({ prediction, compact = false }) => {
  const { explanation, ann, fuzzy } = prediction;
  const { fusion_breakdown, top_contributing_factors, top_activated_rules, delta_from_previous } = explanation;

  return (
    <div className="glass-panel rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Explainable Neuro-Fuzzy Reasoning (XAI)</h3>
            <p className="text-xs text-slate-400">
              Autograd local sensitivity + Mamdani rule firing + α-fusion attribution
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-slate-800/90 text-cyan-300 border border-cyan-500/20">
          {fusion_breakdown.agreement_status.replace('_', ' ')} (Δ={fusion_breakdown.model_divergence.toFixed(1)})
        </span>
      </div>

      {/* Deterministic Natural Language Reasoning */}
      <div className="rounded-lg bg-slate-900/80 border border-slate-700/60 p-3.5 text-xs leading-relaxed text-slate-200">
        {explanation.narrative}
      </div>

      {/* Fusion Attribution Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-medium flex items-center gap-1.5">
            <GitMerge className="w-3.5 h-3.5 text-cyan-400" />
            Fusion Equation: α({fusion_breakdown.alpha.toFixed(2)}) × {prediction.ann_risk.toFixed(1)} + (1−α)({(1 - fusion_breakdown.alpha).toFixed(2)}) × {prediction.fuzzy_risk.toFixed(1)} ={' '}
            <strong className="text-white font-mono">{prediction.hybrid_risk.toFixed(1)}</strong>
          </span>
          <span className="text-slate-400 font-mono">
            ANN Conf: {(ann.confidence * 100).toFixed(0)}% (σ_MC={ann.epistemic_uncertainty.toFixed(3)})
          </span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden flex">
          <div
            className="bg-cyan-500 h-full transition-all duration-500"
            style={{ width: `${(fusion_breakdown.ann_contribution / Math.max(prediction.hybrid_risk, 1)) * 100}%` }}
            title={`ANN Contribution: ${fusion_breakdown.ann_contribution}`}
          />
          <div
            className="bg-indigo-500 h-full transition-all duration-500"
            style={{ width: `${(fusion_breakdown.fuzzy_contribution / Math.max(prediction.hybrid_risk, 1)) * 100}%` }}
            title={`Fuzzy Contribution: ${fusion_breakdown.fuzzy_contribution}`}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-slate-400">
          <span className="text-cyan-400">
            ANN Contribution: +{fusion_breakdown.ann_contribution.toFixed(1)} pts ({fusion_breakdown.ann_weight_pct}%)
          </span>
          <span className="text-indigo-400">
            Fuzzy Contribution: +{fusion_breakdown.fuzzy_contribution.toFixed(1)} pts ({fusion_breakdown.fuzzy_weight_pct}%)
          </span>
        </div>
      </div>

      {/* Two-Column Breakdown: ANN Top Factors & Activated Fuzzy Rules */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        <div className="glass-panel-subtle rounded-lg p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" /> Top ANN Autograd Drivers
          </div>
          {top_contributing_factors.map((f) => (
            <div key={f.feature} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200">
                  {f.label}{' '}
                  <span className="text-slate-400 font-mono">
                    ({f.effective_value} {f.unit}
                    {f.imputed ? ' · IMPUTED' : ''})
                  </span>
                </span>
                <span
                  className={`font-mono ${
                    f.direction === 'increases_risk' ? 'text-orange-400' : 'text-emerald-400'
                  }`}
                >
                  {(f.relative_contribution * 100).toFixed(0)}% ({f.gradient_sensitivity >= 0 ? '+' : ''}
                  {f.gradient_sensitivity.toFixed(2)})
                </span>
              </div>
              <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded ${
                    f.direction === 'increases_risk' ? 'bg-orange-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, f.relative_contribution * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="glass-panel-subtle rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-300">
            <span>Activated Mamdani Rules ({fuzzy.active_rule_count}/{fuzzy.total_rules})</span>
            <span className="font-mono text-slate-400">{fuzzy.dominant_linguistic_risk}</span>
          </div>
          {top_activated_rules.length === 0 ? (
            <p className="text-xs text-slate-400">No rules fired above 0.0; continuous fallback applied.</p>
          ) : (
            <div className="space-y-2">
              {top_activated_rules.map((r) => (
                <div key={r.rule_id} className="rounded bg-slate-900/70 border border-slate-800 p-2 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px] mb-0.5">
                    <span className="text-indigo-300 font-semibold">
                      {r.rule_id} → {r.consequent}
                    </span>
                    <span className="text-cyan-300">Strength: {(r.firing_strength * 100).toFixed(0)}%</span>
                  </div>
                  <p className="text-[11px] text-slate-300">{r.expression}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delta vs Previous + Recommended Precautions */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {delta_from_previous && (
          <div className="glass-panel-subtle rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              {delta_from_previous.risk_delta >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-orange-400" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
              )}
              Change vs Previous Prediction
            </div>
            <p className="text-xs text-slate-300 font-mono">
              {delta_from_previous.previous_hybrid_risk.toFixed(1)} → {prediction.hybrid_risk.toFixed(1)} (
              {delta_from_previous.risk_delta >= 0 ? '+' : ''}
              {delta_from_previous.risk_delta.toFixed(1)} pts)
            </p>
            {delta_from_previous.changed_parameters.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {delta_from_previous.changed_parameters.map((c) => (
                  <span
                    key={c.feature}
                    className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300"
                  >
                    {c.label}: {c.delta >= 0 ? '+' : ''}
                    {c.delta} {c.unit}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className={`glass-panel-subtle rounded-lg p-3.5 space-y-1.5 ${!delta_from_previous ? 'lg:col-span-2' : ''}`}>
          <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Recommended Precautions & Response
          </div>
          <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
            {explanation.recommended_precautions.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-400 pt-1">
            <strong className="text-slate-300">Admin Response:</strong> {explanation.administrative_response}
          </p>
        </div>
      </div>
    </div>
  );
};
