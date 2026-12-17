# Soft Computing Methodology

## 1. Artificial Neural Network (Connectionist Learning)
The ANN captures smooth, higher-order nonlinear interactions (e.g., coupled rainfall intensity × soil saturation and pore water pressure × sine of slope angle). Epistemic uncertainty is estimated at inference time via 25 stochastic Monte Carlo Dropout forward passes, penalized by missing/imputed channels or out-of-range inputs.

## 2. Mamdani Fuzzy Inference System (Symbolic Expert Knowledge)
Five physical variables (`rainfall_intensity`, `soil_moisture`, `slope_angle`, `ground_vibration`, `pore_water_pressure`) are fuzzified into linguistic sets via trapezoidal and triangular membership functions. Twenty-seven geotechnical rules are evaluated using Mamdani `min` conjunction, aggregated via `max` clipping across a 201-point risk universe $[0, 100]$, and defuzzified using the **Centroid (Center of Gravity)** integral:
$$z^* = \frac{\int_0^{100} z \cdot \mu_{\text{agg}}(z)\,dz}{\int_0^{100} \mu_{\text{agg}}(z)\,dz}$$

## 3. Hybrid Fusion & Explainability
The two complementary outputs are fused linearly:
$$\text{Hybrid Risk} = \alpha \cdot \text{ANN Risk} + (1 - \alpha) \cdot \text{Fuzzy Risk}$$
- $\alpha = 0.60$ is provided solely as an initial demonstration default.
- The **Alpha Validation Sweep** in `/api/ann/insights` evaluates $\alpha \in \{0.0, 0.1, \dots, 1.0\}$ on held-out test clusters to inspect ROC-AUC, F1, and Brier Score trade-offs empirically.
- Deterministic XAI combines PyTorch autograd local gradient sensitivities, activated fuzzy rule firing strengths, fusion contribution shares, and delta comparison against the prior assessment.
