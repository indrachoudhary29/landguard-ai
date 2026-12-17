import React, { useEffect, useState } from 'react';
import { Cpu, FlaskConical, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';

export const AnnInsightsPage: React.FC = () => {
  const [insights, setInsights] = useState<any>(null);
  const [evaluation, setEvaluation] = useState<any>(null);

  useEffect(() => {
    Promise.all([api.getAnnInsights(), api.getEvaluation()]).then(([ins, ev]) => {
      setInsights(ins);
      setEvaluation(ev);
    });
  }, []);

  if (!insights || !evaluation) {
    return (
      <div className="glass-panel rounded-xl p-6 text-sm text-slate-300">
        Loading ANN Model Insights & Experimental Evaluation...
      </div>
    );
  }

  const { model_architecture, validation_methodology, test_metrics, permutation_importance, training_history } = insights;
  const { evaluation_protocol, comparison_table, model_details, validation_alpha_sweep, test_alpha_sweep, ablation_study } = evaluation;

  // Merge validation & test alpha curves for side-by-side sensitivity chart
  const alphaChartData = validation_alpha_sweep.map((v: any, idx: number) => ({
    alpha: v.alpha,
    val_f1: v.f1_score,
    val_auc: v.roc_auc,
    test_f1: test_alpha_sweep[idx]?.f1_score ?? null,
    test_auc: test_alpha_sweep[idx]?.roc_auc ?? null,
    test_brier: test_alpha_sweep[idx]?.brier_score ?? null,
  }));

  // Calibration comparison curve (ANN vs Fuzzy vs Hybrid Demo)
  const annName = 'ANN-Only (α = 1.00)';
  const fuzName = 'Mamdani Fuzzy-Only (α = 0.00)';
  const hybName = `Hybrid Demo (α = ${evaluation_protocol.default_demo_alpha.toFixed(2)})`;

  const calBins = (model_details[annName]?.calibration_bins || []).map((b: any, i: number) => ({
    bin: b.bin,
    ideal: Number(((i * 0.2) + 0.1).toFixed(2)),
    ann_obs: b.observed_frequency,
    fuzzy_obs: model_details[fuzName]?.calibration_bins?.[i]?.observed_frequency ?? null,
    hybrid_obs: model_details[hybName]?.calibration_bins?.[i]?.observed_frequency ?? null,
  }));

  const cmModels = [
    { label: 'ANN-Only (α=1.0)', cm: model_details[annName]?.confusion_matrix },
    { label: 'Fuzzy-Only (α=0.0)', cm: model_details[fuzName]?.confusion_matrix },
    { label: `Hybrid (α=${evaluation_protocol.default_demo_alpha.toFixed(2)})`, cm: model_details[hybName]?.confusion_matrix },
  ];

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" /> ANN Insights & Held-Out Experimental Evaluation
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {model_architecture.type} · {model_architecture.total_parameters.toLocaleString()} params ·{' '}
            {evaluation_protocol.split_strategy} (n_test = {evaluation_protocol.test_samples})
          </p>
        </div>
        <span className="text-[11px] font-mono px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200">
          SYNTHETIC DEMONSTRATION BENCHMARK (NOT REAL-WORLD VALIDATION)
        </span>
      </div>

      {/* Primary Held-Out ANN Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'ROC-AUC', val: test_metrics.roc_auc.toFixed(4) },
          { label: 'PR-AUC', val: test_metrics.pr_auc.toFixed(4) },
          { label: 'F1-Score', val: test_metrics.f1_score.toFixed(4) },
          { label: 'Precision', val: test_metrics.precision.toFixed(4) },
          { label: 'Recall', val: test_metrics.recall.toFixed(4) },
          { label: 'Brier Score', val: test_metrics.brier_score.toFixed(4) },
          { label: 'ECE (Calib)', val: (test_metrics.ece ?? 0).toFixed(4) },
        ].map((m) => (
          <div key={m.label} className="glass-panel rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">{m.label}</div>
            <div className="text-xl font-extrabold font-mono text-cyan-300 mt-1">{m.val}</div>
          </div>
        ))}
      </div>

      {/* Model Comparison Table on Identical Held-Out Test Set */}
      <div className="glass-panel rounded-xl p-5 space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-cyan-400" /> Identical Held-Out Test Comparison (n = {evaluation_protocol.test_samples})
            </h3>
            <p className="text-xs text-slate-400">
              α* = {evaluation_protocol.val_selected_hybrid_alpha.toFixed(2)} selected strictly on Validation split (n = {evaluation_protocol.val_samples}) to prevent test leakage.
            </p>
          </div>
        </div>

        <table className="w-full text-left text-xs font-mono">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3 font-sans">Model Variant</th>
              <th className="py-2 pr-3">Acc</th>
              <th className="py-2 pr-3">Prec</th>
              <th className="py-2 pr-3">Rec</th>
              <th className="py-2 pr-3">Spec</th>
              <th className="py-2 pr-3">F1</th>
              <th className="py-2 pr-3">ROC-AUC</th>
              <th className="py-2 pr-3">PR-AUC</th>
              <th className="py-2 pr-3">Brier ↓</th>
              <th className="py-2">ECE ↓</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {comparison_table.map((row: any) => (
              <tr key={row.model} className={row.model.includes('Hybrid') ? 'bg-cyan-950/20' : ''}>
                <td className="py-2.5 pr-3 font-sans font-semibold text-slate-100">{row.model}</td>
                <td className="py-2.5 pr-3">{row.accuracy.toFixed(4)}</td>
                <td className="py-2.5 pr-3">{row.precision.toFixed(4)}</td>
                <td className="py-2.5 pr-3">{row.recall.toFixed(4)}</td>
                <td className="py-2.5 pr-3">{row.specificity.toFixed(4)}</td>
                <td className="py-2.5 pr-3 text-cyan-300 font-bold">{row.f1_score.toFixed(4)}</td>
                <td className="py-2.5 pr-3 text-sky-300">{row.roc_auc.toFixed(4)}</td>
                <td className="py-2.5 pr-3">{row.pr_auc.toFixed(4)}</td>
                <td className="py-2.5 pr-3">{row.brier_score.toFixed(4)}</td>
                <td className="py-2.5">{row.ece.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Side-by-Side Confusion Matrices + Topology + Leakage Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-panel rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">Neural Network Topology</h3>
          <div className="space-y-2">
            {model_architecture.layers.map((l: any, idx: number) => (
              <div key={idx} className="rounded-lg bg-slate-900/75 border border-slate-800 p-2 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-cyan-300">{l.name}</div>
                  <div className="text-[11px] text-slate-400">{l.details}</div>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-white">{l.units}</span>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-slate-400 pt-1">
            Loss: <span className="text-slate-200">{model_architecture.loss_function}</span> (pos_weight={model_architecture.pos_weight}) ·{' '}
            {model_architecture.uncertainty_method}
          </div>
        </div>

        <div className="lg:col-span-7 glass-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Side-by-Side Confusion Matrices (n = {evaluation_protocol.test_samples})</h3>
            <span className="text-[11px] text-emerald-300 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Disjoint Spatial Clusters
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {cmModels.map((item) => (
              <div key={item.label} className="glass-panel-subtle rounded-xl p-3 space-y-2">
                <div className="text-xs font-semibold text-cyan-300 text-center">{item.label}</div>
                {item.cm && (
                  <div className="grid grid-cols-2 gap-2 text-center text-xs font-mono">
                    <div className="rounded-lg p-2 bg-emerald-500/15 border border-emerald-500/30">
                      <div className="text-[10px] text-emerald-300">TN</div>
                      <div className="text-base font-bold text-white">{item.cm.tn}</div>
                    </div>
                    <div className="rounded-lg p-2 bg-amber-500/15 border border-amber-500/30">
                      <div className="text-[10px] text-amber-300">FP</div>
                      <div className="text-base font-bold text-white">{item.cm.fp}</div>
                    </div>
                    <div className="rounded-lg p-2 bg-red-500/15 border border-red-500/30">
                      <div className="text-[10px] text-red-300">FN</div>
                      <div className="text-base font-bold text-white">{item.cm.fn}</div>
                    </div>
                    <div className="rounded-lg p-2 bg-cyan-500/15 border border-cyan-500/30">
                      <div className="text-[10px] text-cyan-300">TP</div>
                      <div className="text-base font-bold text-white">{item.cm.tp}</div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="text-[11px] text-slate-400">
            Split Hygiene: {validation_methodology.leakage_prevention.join(' ')}
          </div>
        </div>
      </div>

      {/* ROC Curve, PR Curve, Training Curve, Calibration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-3">ROC Curve Comparison (Test Set)</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={test_metrics.roc_curve} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="fpr" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 1]} stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
                <Line type="monotone" dataKey="tpr" name={`ANN TPR (AUC=${test_metrics.roc_auc.toFixed(3)})`} stroke="#22d3ee" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-3">Precision-Recall Curve (Test Set, PR-AUC={test_metrics.pr_auc.toFixed(3)})</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={test_metrics.pr_curve || []} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="recall" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 1]} stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
                <Line type="monotone" dataKey="precision" name="Precision" stroke="#818cf8" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-3">Training & Validation Loss Curve</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={training_history} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="epoch" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="train_loss" name="Train Loss" stroke="#38bdf8" dot={false} />
                <Line type="monotone" dataKey="val_loss" name="Val Loss" stroke="#f59e0b" dot={false} />
                <Line type="monotone" dataKey="val_roc_auc" name="Val ROC-AUC" stroke="#10b981" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-3">Probability Calibration Reliability Diagram</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={calBins} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="bin" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 1]} stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="linear" dataKey="ideal" name="Perfect Calibration" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                <Line type="monotone" dataKey="ann_obs" name="ANN Observed" stroke="#22d3ee" strokeWidth={2} />
                <Line type="monotone" dataKey="fuzzy_obs" name="Fuzzy Observed" stroke="#818cf8" strokeWidth={2} />
                <Line type="monotone" dataKey="hybrid_obs" name="Hybrid Observed" stroke="#10b981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Alpha Sensitivity & Permutation Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">α Sensitivity Analysis (Validation vs. Held-Out Test)</h3>
          <p className="text-xs text-slate-400 mb-3">
            α*={evaluation_protocol.val_selected_hybrid_alpha.toFixed(2)} chosen from Validation curve; Test curve plotted post-hoc only.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={alphaChartData} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="alpha" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 1]} stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine x={evaluation_protocol.val_selected_hybrid_alpha} stroke="#10b981" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="val_f1" name="Val F1" stroke="#38bdf8" strokeWidth={2} />
                <Line type="monotone" dataKey="test_f1" name="Test F1" stroke="#22d3ee" strokeWidth={2} strokeDasharray="4 2" />
                <Line type="monotone" dataKey="test_auc" name="Test ROC-AUC" stroke="#818cf8" strokeWidth={2} />
                <Line type="monotone" dataKey="test_brier" name="Test Brier ↓" stroke="#f59e0b" strokeWidth={1.6} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">Global Permutation Feature Importance</h3>
          <p className="text-xs text-slate-400 mb-3">ROC-AUC drop on held-out test set when each sensor channel is permuted</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={permutation_importance} layout="vertical" margin={{ top: 5, right: 20, left: 30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis type="number" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="label" width={130} stroke="#94a3b8" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1426', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px', fontSize: '11px' }} />
                <Bar dataKey="auc_drop" name="ROC-AUC Drop" fill="#38bdf8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Ablation Study Table */}
      <div className="glass-panel rounded-xl p-5 overflow-x-auto space-y-2">
        <h3 className="text-sm font-semibold text-slate-100">Controlled Ablation Study (Identical Disjoint Cluster Splits)</h3>
        <p className="text-xs text-slate-400">
          Quantifies the empirical contribution of class-imbalance weighting, dropout regularization, and critical geotechnical sensors.
        </p>
        <table className="w-full text-left text-xs font-mono">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3 font-sans">Ablation Variant</th>
              <th className="py-2 pr-3">ROC-AUC</th>
              <th className="py-2 pr-3">Δ AUC</th>
              <th className="py-2 pr-3">F1-Score</th>
              <th className="py-2 pr-3">Δ F1</th>
              <th className="py-2 pr-3">Recall</th>
              <th className="py-2">Brier ↓</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {ablation_study.map((ab: any) => (
              <tr key={ab.variant}>
                <td className="py-2 pr-3 font-sans text-slate-200">{ab.variant}</td>
                <td className="py-2 pr-3">{ab.roc_auc.toFixed(4)}</td>
                <td className={`py-2 pr-3 ${ab.delta_auc_vs_full < 0 ? 'text-orange-400' : 'text-emerald-400'}`}>
                  {ab.delta_auc_vs_full >= 0 ? '+' : ''}
                  {ab.delta_auc_vs_full.toFixed(4)}
                </td>
                <td className="py-2 pr-3">{ab.f1_score.toFixed(4)}</td>
                <td className={`py-2 pr-3 ${ab.delta_f1_vs_full < 0 ? 'text-orange-400' : 'text-emerald-400'}`}>
                  {ab.delta_f1_vs_full >= 0 ? '+' : ''}
                  {ab.delta_f1_vs_full.toFixed(4)}
                </td>
                <td className="py-2 pr-3">{ab.recall.toFixed(4)}</td>
                <td className="py-2">{ab.brier_score.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
