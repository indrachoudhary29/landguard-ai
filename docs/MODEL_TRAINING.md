# Model Training & Evaluation Guide

## Running the Training Pipeline
```bash
cd backend
python ml/train_pipeline.py
```
This script:
1. Generates (or loads) the 3,600-sample grouped dataset in `backend/artifacts/landslide_dataset.csv`.
2. Performs a spatial cluster group split (`cluster_id` disjoint train/val/test).
3. Fits median imputation and Z-score normalization strictly on the training set.
4. Trains the PyTorch Multi-Layer Perceptron (`8 -> 64 -> 32 -> 16 -> 1` with `LayerNorm`, `GELU`, `Dropout(0.15)`) for 55 epochs using `AdamW`, cosine annealing learning rate schedule, and class-weighted `BCEWithLogitsLoss`.
5. Saves weights + scaler to `backend/artifacts/ann_model.pt` and evaluation metrics (Confusion Matrix, Precision, Recall, F1, ROC-AUC, PR-AUC, Brier Score, Permutation Importance, Training History) to `backend/artifacts/ann_report.json`.

## Observed Synthetic Benchmark Output
On held-out spatial clusters (`n=3600` total, seed `42`):
- Accuracy: `0.8817`
- Precision: `0.8214`
- Recall: `0.7709`
- F1-Score: `0.7954`
- ROC-AUC: `0.9307`

*(Note: Results reflect the synthetic demonstration dataset and must not be represented as real-world field accuracy.)*
