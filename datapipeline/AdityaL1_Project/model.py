"""
Step 3: The core model.

Two signals, combined:

1. Statistical SDI (explainable, deterministic)
   Weighted combination of per-parameter z-scores -> 0-100 scale.
   This is what powers the "why am I getting this alert" panel, since each
   parameter's contribution is directly readable.

2. Isolation Forest anomaly score (learned, unsupervised)
   Trained on the feature matrix (z-scores + rates of change). Doesn't need
   labeled storm events -- it learns what "normal" multivariate behavior looks
   like and flags points that don't fit that pattern. This is your "we trained
   a model" claim, and it's honestly unsupervised so it doesn't require you to
   have hand-labeled storm windows.

Final SDI = blend of both, so you get a number that's both learned AND
explainable -- if asked "how did the model decide this", you always have the
z-score breakdown as backup, even if the Isolation Forest flagged it first.
"""

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
import joblib

from features import PARAMS, get_feature_matrix

# Weights for the statistical SDI - tune these based on domain reasoning
# (e.g. speed and proton flux are generally the more direct storm indicators)
SDI_WEIGHTS = {
    "solar_wind_speed": 0.35,
    "proton_flux": 0.25,
    "density": 0.20,
    "temperature": 0.20,
}

# How much weight the ML anomaly score gets vs the statistical score
# in the final blended SDI. 0.4 means: 40% model, 60% explainable stats.
ML_BLEND_WEIGHT = 0.4


def compute_statistical_sdi(df: pd.DataFrame) -> pd.DataFrame:
    """
    Converts z-scores into a 0-100 statistical SDI plus per-parameter
    contribution percentages (for the explainability panel).
    """
    df = df.copy()

    # Clip z-scores so one wild outlier doesn't dominate; 5 sigma = essentially max
    clipped = {p: df[f"{p}_zscore"].clip(0, 5) / 5.0 for p in PARAMS}

    weighted = sum(clipped[p] * SDI_WEIGHTS[p] for p in PARAMS)
    df["statistical_sdi"] = (weighted * 100).clip(0, 100)

    # Contribution % per parameter (for the "why" panel) - normalize weighted
    # contributions to sum to 100% of the alert, not of the raw weight
    total = sum(clipped[p] * SDI_WEIGHTS[p] for p in PARAMS).replace(0, np.nan)
    for p in PARAMS:
        contrib = (clipped[p] * SDI_WEIGHTS[p] / total * 100).fillna(0)
        df[f"{p}_contribution_pct"] = contrib.round(1)

    return df


def train_isolation_forest(df: pd.DataFrame, contamination=0.05):
    """
    Trains on the feature matrix. contamination=0.05 means we expect roughly
    5% of points to be anomalous - tune this based on how much of your dataset
    is actually storm-affected (check with your injected storm window length
    or real historical storm frequency).
    """
    X = get_feature_matrix(df)
    model = IsolationForest(
        n_estimators=200,
        contamination=contamination,
        random_state=42,
    )
    model.fit(X)
    return model


def compute_ml_anomaly_score(model: IsolationForest, df: pd.DataFrame) -> pd.Series:
    """
    IsolationForest.decision_function returns higher = more normal.
    We flip and rescale to 0-100 so higher = more anomalous, matching statistical_sdi.
    """
    X = get_feature_matrix(df)
    raw_scores = model.decision_function(X)  # roughly -0.5 to 0.5, higher = normal

    # Rescale: invert so higher = more anomalous, then min-max to 0-100
    inverted = -raw_scores
    scaled = (inverted - inverted.min()) / (inverted.max() - inverted.min() + 1e-9)
    return pd.Series(scaled * 100, index=df.index)


def compute_final_sdi(df: pd.DataFrame, model: IsolationForest) -> pd.DataFrame:
    df = compute_statistical_sdi(df)
    df["ml_anomaly_score"] = compute_ml_anomaly_score(model, df)

    df["final_sdi"] = (
        (1 - ML_BLEND_WEIGHT) * df["statistical_sdi"]
        + ML_BLEND_WEIGHT * df["ml_anomaly_score"]
    ).clip(0, 100)

    df["alert_level"] = pd.cut(
        df["final_sdi"],
        bins=[-0.1, 30, 60, 80, 100],
        labels=["NORMAL", "WATCH", "WARNING", "CRITICAL"],
    )

    return df


def save_model(model, path="/home/claude/alarm_persona/output/isolation_forest.joblib"):
    joblib.dump(model, path)


def load_model(path="/home/claude/alarm_persona/output/isolation_forest.joblib"):
    return joblib.load(path)


if __name__ == "__main__":
    from data_loader import generate_synthetic_data
    from features import add_features

    df = generate_synthetic_data()
    df = add_features(df)

    model = train_isolation_forest(df)
    save_model(model)

    df = compute_final_sdi(df, model)

    print("Storm 1 window (index ~2500-2560):")
    print(df.loc[2500:2560:10, ["timestamp", "statistical_sdi", "ml_anomaly_score", "final_sdi", "alert_level"]])

    print("\nQuiet period (index 0-60):")
    print(df.loc[0:60:10, ["timestamp", "statistical_sdi", "ml_anomaly_score", "final_sdi", "alert_level"]])

    df.to_csv("/home/claude/alarm_persona/output/scored_data.csv", index=False)
    print("\nSaved full scored dataset to output/scored_data.csv")
