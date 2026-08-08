"""
Step 2: Feature engineering

For each raw parameter, compute:
    - rolling mean (adaptive baseline, NOT a fixed threshold)
    - rolling std
    - z-score  = (current - rolling_mean) / rolling_std
    - rate of change over last N steps

These z-scores feed BOTH:
    (a) the statistical SDI (explainable, always available)
    (b) as input features to the Isolation Forest model

This dual-use is deliberate: it's how you build the "why am I getting this
alert" panel later (Person B needs the per-parameter z-scores, not just the
final score).
"""

import pandas as pd
import numpy as np

PARAMS = ["proton_flux", "solar_wind_speed", "density", "temperature"]

# Baseline window: how far back to look for "normal" (adaptive baseline).
# 60 = last 60 minutes at 1-min resolution. Tune based on your data frequency.
BASELINE_WINDOW = 60
ROC_WINDOW = 10  # rate-of-change window


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()

    for p in PARAMS:
        roll_mean = df[p].rolling(BASELINE_WINDOW, min_periods=10).mean()
        roll_std = df[p].rolling(BASELINE_WINDOW, min_periods=10).std()
        roll_std = roll_std.replace(0, np.nan)  # avoid divide-by-zero

        df[f"{p}_zscore"] = (df[p] - roll_mean) / roll_std
        df[f"{p}_roc"] = df[p].diff(ROC_WINDOW) / ROC_WINDOW

    # Fill early rows (not enough history yet) with 0 = "assume normal"
    zscore_cols = [f"{p}_zscore" for p in PARAMS]
    roc_cols = [f"{p}_roc" for p in PARAMS]
    df[zscore_cols + roc_cols] = df[zscore_cols + roc_cols].fillna(0)

    return df


def get_feature_matrix(df: pd.DataFrame) -> np.ndarray:
    """Feature matrix for the Isolation Forest: z-scores + rates of change."""
    cols = [f"{p}_zscore" for p in PARAMS] + [f"{p}_roc" for p in PARAMS]
    return df[cols].values


if __name__ == "__main__":
    from data_loader import generate_synthetic_data

    df = generate_synthetic_data()
    df = add_features(df)
    print(df[["timestamp"] + [f"{p}_zscore" for p in PARAMS]].iloc[2500:2530])
