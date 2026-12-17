import React, { useState } from 'react';
import { BookOpen, FileCode2, GitBranch, Sigma } from 'lucide-react';

const RESEARCH_SECTIONS = [
  { id: '1', title: '1. Introduction', content: 'Rainfall-triggered landslides represent a high-impact geohazard across steep mountainous corridors. LANDGUARD AI investigates a hybrid neuro-fuzzy soft computing paradigm that pairs connectionist pattern recognition (PyTorch ANN) with transparent expert linguistic inference (Mamdani Fuzzy Logic) for early warning decision support.' },
  { id: '2', title: '2. Background of Landslide Prediction', content: 'Traditional warning frameworks rely on empirical rainfall Intensity-Duration (ID) curves [5] or static GIS susceptibility maps. However, slope failure is governed by nonlinear coupling between instantaneous rainfall, antecedent moisture, subsurface pore water pressure, slope geometry, and seismic/dynamic micro-tremors [7], [12].' },
  { id: '3', title: '3. Problem Identification', content: 'Standalone neural networks learn complex boundaries well [6] but act as opaque black boxes during emergency decision-making. Conversely, purely heuristic fuzzy rule bases offer high interpretability but lack data-driven parameter calibration.' },
  { id: '4', title: '4. Research Motivation', content: 'Disaster management authorities require actionable alerts accompanied by uncertainty estimates, contributing sensor drivers, and auditable domain rules rather than an uncalibrated scalar probability.' },
  { id: '5', title: '5. Problem Statement', content: 'Design and evaluate an end-to-end, uncertainty-aware Hybrid Neuro-Fuzzy Landslide Early Warning System capable of ingesting multi-sensor telemetry, fusing neural and Mamdani fuzzy risk scores with leakage-free validation, and generating explainable 4-tier alerts.' },
  { id: '6', title: '6. Research Objectives', content: '1) Implement a regularized PyTorch MLP with MC Dropout uncertainty and autograd feature sensitivity; 2) Implement a complete Mamdani FIS with centroid defuzzification; 3) Validate α-weighted fusion on disjoint spatial validation clusters; 4) Compare ANN-only, Fuzzy-only, and Hybrid variants on identical held-out observations; 5) Build a real-time IoT simulation and XAI command interface.' },
  { id: '7', title: '7. Literature Review', content: 'Zadeh [1] established fuzzy sets; Mamdani & Assilian [2] formalized linguistic rule control; Jang [3] unified neural learning and fuzzy inference via ANFIS; Pradhan & Lee [6] and Tien Bui et al. [7] demonstrated ANN and neuro-fuzzy landslide susceptibility modeling; Guzzetti et al. [5], [12] and Reichenbach et al. [11] reviewed rainfall thresholds, statistical susceptibility quality, and operational LEWS challenges; Gal & Ghahramani [9] formalized MC Dropout uncertainty; Guo et al. [10] highlighted probability calibration.' },
  { id: '8', title: '8. Existing System', content: 'Existing regional LEWSs typically depend on single-variable rain-gauge thresholds or batch GIS susceptibility overlays updated offline [12], with limited real-time telemetry fault detection.' },
  { id: '9', title: '9. Limitations of Existing Approaches', content: '1) Inability to model nonlinear subsurface pore-pressure interactions; 2) Lack of epistemic uncertainty bounds; 3) Absence of sensor dropout/spike resilience; 4) Poor decision explainability for civil administrators.' },
  { id: '10', title: '10. Proposed System', content: 'LANDGUARD AI processes 8 environmental/geotechnical signals through parallel PyTorch ANN and Mamdani Fuzzy branches, fuses them via configurable α, computes deterministic XAI narratives, and emits 4-tier early warnings over REST and WebSockets.' },
  { id: '11', title: '11. Research Methodology', content: 'Uses spatial cluster group splitting (18 terrain clusters partitioned 65% train / 15% val / 20% test) to eliminate spatial data leakage. Imputation medians and Z-score scalers are fit strictly on training data. Hyperparameters and α* are selected on validation clusters only.' },
  { id: '12', title: '12. Mathematical Formulation', content: 'Standardization: z_i = (x_i − μ_train,i) / σ_train,i. ANN logit: f_θ(z) -> p_ANN = σ(f_θ(z)), MC uncertainty σ_MC = std({p_t}_{t=1}^{25}). Mamdani rule strength: w_r = min_j μ_{A_{r,j}}(x_j). Centroid: z* = Σ z·μ_agg(z) / Σ μ_agg(z). Hybrid Fusion: R_hybrid = α·(100·p_ANN) + (1−α)·z*.' },
  { id: '13', title: '13. ANN Architecture', content: '8-input Multi-Layer Perceptron: Linear(8,64)→LayerNorm→GELU→Dropout(0.15)→Linear(64,32)→LayerNorm→GELU→Dropout(0.15)→Linear(32,16)→GELU→Linear(16,1) (3,393 parameters), optimized via AdamW and class-weighted BCEWithLogitsLoss.' },
  { id: '14', title: '14. Fuzzy Inference Architecture', content: 'Five fuzzified inputs (Rainfall, Soil Moisture, Slope Angle, Ground Vibration, Pore Water Pressure) across 19 trapezoidal/triangular terms, 27 expert IF-THEN rules, min-max implication/aggregation over 201 discrete points [0,100], and Center-of-Gravity defuzzification.' },
  { id: '15', title: '15. Hybrid Integration', content: 'Linear convex combination R_hybrid = α·R_ANN + (1−α)·R_Fuzzy balances nonlinear data fitting with rule-based monotonicity and domain transparency. Validation sweep identifies α* empirically.' },
  { id: '16', title: '16. Experimental Setup', content: 'Evaluated on 600 strictly held-out test observations across disjoint spatial clusters (from 3,600 total synthetic physics-informed samples) using Accuracy, Precision, Recall, Specificity, F1, ROC-AUC, PR-AUC, Brier Score, ECE, and controlled feature/loss ablations.' },
  { id: '17', title: '17. Results and Discussion', content: 'All comparative metrics are reported transparently in ANN Model Insights: the data-driven ANN achieves strong discrimination on the synthetic benchmark, while Mamdani fuzzy logic provides monotonic rule interpretability and hybrid fusion blends predictive calibration with auditable reasoning.' },
  { id: '18', title: '18. Advantages', content: 'Combines high nonlinear discrimination, explicit domain rule traceability, MC Dropout uncertainty, missing-sensor imputation awareness, real-time anomaly detection, and ESP32/MQTT ingestion readiness.' },
  { id: '19', title: '19. Limitations', content: 'Trained and benchmarked on a synthetic physics-informed dataset rather than multi-year site-specific field piezometer inventories; station coordinates and telemetry streams are simulated demonstrations.' },
  { id: '20', title: '20. Future Scope', content: 'Field calibration against empirical catalogs (e.g., NASA GLC [8]), LoRaWAN/ESP32 hardware deployment via /api/iot/ingest, adaptive ANFIS rule tuning [3], and PostgreSQL/TimescaleDB scaling.' },
  { id: '21', title: '21. Conclusion', content: 'LANDGUARD AI establishes a reproducible, scientifically transparent MCA-level soft computing blueprint uniting neural learning, Mamdani fuzzy reasoning, and explainable early warning delivery.' },
];

const IEEE_REFERENCES = [
  '[1] L. A. Zadeh, "Fuzzy sets," Information and Control, vol. 8, no. 3, pp. 338–353, 1965, doi: 10.1016/S0019-9958(65)90241-X.',
  '[2] E. H. Mamdani and S. Assilian, "An experiment in linguistic synthesis with a fuzzy logic controller," International Journal of Man-Machine Studies, vol. 7, no. 1, pp. 1–13, 1975.',
  '[3] J.-S. R. Jang, "ANFIS: adaptive-network-based fuzzy inference system," IEEE Transactions on Systems, Man, and Cybernetics, vol. 23, no. 3, pp. 665–685, 1993, doi: 10.1109/21.256541.',
  '[4] L. Breiman, "Random forests," Machine Learning, vol. 45, pp. 5–32, 2001, doi: 10.1023/A:1010933404324.',
  '[5] F. Guzzetti, S. Peruccacci, M. Rossi, and C. P. Stark, "Rainfall thresholds for the initiation of landslides in central and southern Europe," Meteorology and Atmospheric Physics, vol. 98, pp. 239–267, 2007, doi: 10.1007/s00703-007-0262-7.',
  '[6] B. Pradhan and S. Lee, "Landslide susceptibility assessment and factor effect analysis: backpropagation artificial neural networks and their comparison with frequency ratio and bivariate logistic regression modelling," Environmental Modelling & Software, vol. 25, no. 6, pp. 747–759, 2010, doi: 10.1016/j.envsoft.2009.10.016.',
  '[7] D. Tien Bui, B. Pradhan, O. Löfman, I. Revhaug, and Ø. B. Dick, "Landslide susceptibility mapping at Hoa Binh province (Vietnam) using an adaptive neuro-fuzzy inference system and GIS," Computers & Geosciences, vol. 45, pp. 199–211, 2012.',
  '[8] D. B. Kirschbaum, T. Stanley, and Y. Zhou, "Spatial and temporal analysis of a global landslide catalog," Geomorphology, vol. 249, pp. 4–15, 2015, doi: 10.1016/j.geomorph.2015.03.016.',
  '[9] Y. Gal and Z. Ghahramani, "Dropout as a Bayesian approximation: Representing model uncertainty in deep learning," in Proc. 33rd Int. Conf. Machine Learning (ICML), PMLR 48, pp. 1050–1059, 2016.',
  '[10] C. Guo, G. Pleiss, Y. Sun, and K. Q. Weinberger, "On calibration of modern neural networks," in Proc. 34th Int. Conf. Machine Learning (ICML), PMLR 70, pp. 1321–1330, 2017.',
  '[11] P. Reichenbach, M. Rossi, B. D. Malamud, M. Mihir, and F. Guzzetti, "A review of statistically-based landslide susceptibility models," Earth-Science Reviews, vol. 180, pp. 60–91, 2018, doi: 10.1016/j.earscirev.2018.03.001.',
  '[12] F. Guzzetti et al., "Geographical landslide early warning systems," Earth-Science Reviews, vol. 200, 102973, 2020, doi: 10.1016/j.earscirev.2019.102973.',
];

export const ResearchMethodologyPage: React.FC = () => {
  const [diagramTab, setDiagramTab] = useState<'dfd' | 'workflow' | 'uml'>('dfd');

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-cyan-400" /> MCA Research Paper & Methodology Module
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Complete 21-section academic formulation, formal DFD/Workflow/UML diagrams, mathematical equations, and IEEE references.
          </p>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
          IEEE FORMAT · VERIFIED CITATIONS
        </span>
      </div>

      {/* Mathematical Formulation Highlight */}
      <div className="glass-panel rounded-xl p-5 space-y-3">
        <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
          <Sigma className="w-4 h-4" /> Core Mathematical Formulation
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
          <div className="glass-panel-subtle rounded-lg p-3">
            <div className="text-slate-400 text-[11px] mb-1">1. PyTorch ANN & MC Uncertainty</div>
            <div className="text-cyan-200">p_ANN = σ(MLP_θ((x − μ_tr) / σ_tr))</div>
            <div className="text-slate-300 mt-1">σ_MC = std({'{'}p^(t){'}'}_t=1..25)</div>
          </div>
          <div className="glass-panel-subtle rounded-lg p-3">
            <div className="text-slate-400 text-[11px] mb-1">2. Mamdani Centroid Defuzzification</div>
            <div className="text-indigo-200">w_r = min_j μ_A(r,j)(x_j)</div>
            <div className="text-slate-300 mt-1">z* = Σ z·μ_agg(z) / Σ μ_agg(z)</div>
          </div>
          <div className="glass-panel-subtle rounded-lg p-3">
            <div className="text-slate-400 text-[11px] mb-1">3. Hybrid Fusion & Classification</div>
            <div className="text-emerald-200">R_hyb = α·(100·p_ANN) + (1−α)·z*</div>
            <div className="text-slate-300 mt-1">Tier ∈ {'{'}GREEN, YELLOW, ORANGE, RED{'}'}</div>
          </div>
        </div>
      </div>

      {/* Interactive Engineering Diagrams (DFD / Workflow / UML) */}
      <div className="glass-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-400" /> System Engineering Diagrams
          </h3>
          <div className="flex gap-1.5 text-xs">
            {[
              { id: 'dfd', label: 'DFD (Level 0 & 1)' },
              { id: 'workflow', label: 'Prediction Workflow' },
              { id: 'uml', label: 'UML Sequence Diagram' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setDiagramTab(t.id as any)}
                className={`px-3 py-1 rounded-lg border cursor-pointer ${
                  diagramTab === t.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-4 overflow-x-auto">
          {diagramTab === 'dfd' && (
            <svg viewBox="0 0 860 220" className="w-full min-w-[680px] h-52">
              <defs>
                <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8" />
                </marker>
              </defs>
              <rect x="15" y="75" width="130" height="65" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="80" y="103" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">IoT Simulator /</text>
              <text x="80" y="120" textAnchor="middle" fill="#38bdf8" fontSize="10">ESP32 Telemetry</text>

              <rect x="190" y="75" width="140" height="65" rx="8" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.5" />
              <text x="260" y="103" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">1.0 Preprocess</text>
              <text x="260" y="120" textAnchor="middle" fill="#94a3b8" fontSize="10">& Fault Check</text>

              <rect x="380" y="25" width="145" height="55" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="452" y="50" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">2.1 PyTorch ANN</text>
              <text x="452" y="66" textAnchor="middle" fill="#38bdf8" fontSize="10">MC Dropout + Grad</text>

              <rect x="380" y="135" width="145" height="55" rx="8" fill="#0f172a" stroke="#818cf8" strokeWidth="1.5" />
              <text x="452" y="160" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">2.2 Mamdani FIS</text>
              <text x="452" y="176" textAnchor="middle" fill="#818cf8" fontSize="10">27 Rules + Centroid</text>

              <rect x="575" y="75" width="125" height="65" rx="8" fill="#0f172a" stroke="#10b981" strokeWidth="1.5" />
              <text x="637" y="103" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">3.0 Hybrid Fusion</text>
              <text x="637" y="120" textAnchor="middle" fill="#10b981" fontSize="10">& XAI Engine</text>

              <rect x="740" y="25" width="105" height="55" rx="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.5" />
              <text x="792" y="50" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700">D1: SQLite DB</text>
              <text x="792" y="66" textAnchor="middle" fill="#f59e0b" fontSize="9">Logs & Alerts</text>

              <rect x="740" y="135" width="105" height="55" rx="8" fill="#0f172a" stroke="#f97316" strokeWidth="1.5" />
              <text x="792" y="160" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700">React Dashboard</text>
              <text x="792" y="176" textAnchor="middle" fill="#f97316" fontSize="9">WS + Alerts</text>

              <line x1="145" y1="107" x2="188" y2="107" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
              <line x1="330" y1="95" x2="378" y2="55" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
              <line x1="330" y1="120" x2="378" y2="160" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
              <line x1="525" y1="55" x2="573" y2="95" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
              <line x1="525" y1="160" x2="573" y2="120" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
              <line x1="700" y1="95" x2="738" y2="55" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
              <line x1="700" y1="120" x2="738" y2="160" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
            </svg>
          )}

          {diagramTab === 'workflow' && (
            <svg viewBox="0 0 860 170" className="w-full min-w-[680px] h-44">
              <defs>
                <marker id="arrowW" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#22d3ee" />
                </marker>
              </defs>
              {[
                { x: 10, t: 'Ingest 8 Sensors', s: 'Missing/Spike Check' },
                { x: 150, t: 'Train-Median Impute', s: '& Z-Score Scale' },
                { x: 290, t: 'ANN Forward + MC', s: '25 Passes + Grad' },
                { x: 430, t: 'Mamdani Inference', s: 'Fuzzify→Max→COG' },
                { x: 570, t: 'α-Weighted Fusion', s: 'α·ANN + (1-α)·Fuz' },
                { x: 710, t: '4-Tier Alerting', s: 'GREEN..RED + XAI' },
              ].map((b, i) => (
                <g key={b.t}>
                  <rect x={b.x} y="50" width="125" height="62" rx="8" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.4" />
                  <text x={b.x + 62} y="76" textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontWeight="700">{b.t}</text>
                  <text x={b.x + 62} y="95" textAnchor="middle" fill="#94a3b8" fontSize="9.5">{b.s}</text>
                  {i < 5 && (
                    <line x1={b.x + 125} y1="81" x2={b.x + 148} y2="81" stroke="#22d3ee" strokeWidth="1.5" markerEnd="url(#arrowW)" />
                  )}
                </g>
              ))}
            </svg>
          )}

          {diagramTab === 'uml' && (
            <svg viewBox="0 0 860 220" className="w-full min-w-[680px] h-52">
              {[
                { x: 60, name: 'Client UI' },
                { x: 250, name: 'FastAPI' },
                { x: 440, name: 'ANNEngine' },
                { x: 630, name: 'MamdaniFIS' },
                { x: 790, name: 'SQLiteDB' },
              ].map((l) => (
                <g key={l.name}>
                  <rect x={l.x - 45} y="10" width="90" height="28" rx="6" fill="#1e293b" stroke="#38bdf8" />
                  <text x={l.x} y="28" textAnchor="middle" fill="#e2e8f0" fontSize="10.5" fontWeight="700">{l.name}</text>
                  <line x1={l.x} y1="38" x2={l.x} y2="210" stroke="#334155" strokeDasharray="4 4" />
                </g>
              ))}
              <text x="155" y="64" textAnchor="middle" fill="#38bdf8" fontSize="10">POST /api/predict →</text>
              <line x1="60" y1="70" x2="250" y2="70" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="345" y="92" textAnchor="middle" fill="#22d3ee" fontSize="10">predict(inputs) →</text>
              <line x1="250" y1="98" x2="440" y2="98" stroke="#22d3ee" strokeWidth="1.5" />
              <text x="440" y="122" textAnchor="middle" fill="#818cf8" fontSize="10">infer(inputs) →</text>
              <line x1="250" y1="128" x2="630" y2="128" stroke="#818cf8" strokeWidth="1.5" />
              <text x="520" y="152" textAnchor="middle" fill="#10b981" fontSize="10">fuse(α) + XAI + save() →</text>
              <line x1="250" y1="158" x2="790" y2="158" stroke="#10b981" strokeWidth="1.5" />
              <text x="155" y="184" textAnchor="middle" fill="#f8fafc" fontSize="10">← HybridPrediction JSON</text>
              <line x1="250" y1="190" x2="60" y2="190" stroke="#f8fafc" strokeDasharray="3 3" strokeWidth="1.5" />
            </svg>
          )}
        </div>
      </div>

      {/* 21 Research Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {RESEARCH_SECTIONS.map((sec) => (
          <div key={sec.id} className="glass-panel rounded-xl p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-cyan-300">{sec.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{sec.content}</p>
          </div>
        ))}
      </div>

      {/* IEEE References */}
      <div className="glass-panel rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-cyan-400" /> Verified IEEE Academic References
        </h3>
        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          {IEEE_REFERENCES.map((ref) => (
            <p key={ref} className="pl-4 -indent-4">
              {ref}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
};
