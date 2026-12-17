"""End-to-end training and experimental evaluation script for LANDGUARD AI."""

from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import ARTIFACTS_DIR
from fuzzy.mamdani_engine import MamdaniFuzzyEngine
from ml.dataset_generator import generate_synthetic_landslide_dataset
from ml.ann_engine import ANNEngine
from ml.evaluation import run_experimental_evaluation


def run_training() -> dict:
    dataset_path = ARTIFACTS_DIR / "landslide_dataset.csv"
    df, meta = generate_synthetic_landslide_dataset(n_samples=3600, seed=42, save_path=dataset_path)
    engine = ANNEngine(ARTIFACTS_DIR)
    report = engine.train(df, epochs=55, seed=42)

    fuzzy = MamdaniFuzzyEngine()
    eval_report = run_experimental_evaluation(df, engine, fuzzy)

    print(f"Dataset generated: {meta.n_samples} samples, positive rate={meta.positive_rate:.2%}")
    print(
        f"Test Metrics (held-out clusters): "
        f"Acc={report['test_metrics']['accuracy']:.4f}, "
        f"Prec={report['test_metrics']['precision']:.4f}, "
        f"Rec={report['test_metrics']['recall']:.4f}, "
        f"F1={report['test_metrics']['f1_score']:.4f}, "
        f"ROC-AUC={report['test_metrics']['roc_auc']:.4f}, "
        f"ECE={report['test_metrics']['ece']:.4f}"
    )
    print("\nHeld-Out Model Comparison (n=600):")
    for row in eval_report["comparison_table"]:
        print(
            f"  {row['model']}: F1={row['f1_score']:.4f}, "
            f"ROC-AUC={row['roc_auc']:.4f}, PR-AUC={row['pr_auc']:.4f}, "
            f"Brier={row['brier_score']:.4f}, ECE={row['ece']:.4f}"
        )
    return {"ann_report": report, "experimental_evaluation": eval_report}


if __name__ == "__main__":
    run_training()
