import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import joblib


# --------------------------------------------------
# PROJECT PATHS
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

input_file = (
    PROJECT_ROOT
    / "output"
    / "swis_ml_ready.csv"
)

model_dir = PROJECT_ROOT / "models"
model_dir.mkdir(parents=True, exist_ok=True)

model_file = model_dir / "swis_isolation_forest.joblib"
scaler_file = model_dir / "swis_scaler.joblib"


# --------------------------------------------------
# LOAD DATA
# --------------------------------------------------

print("=" * 80)
print("SWIS ISOLATION FOREST TRAINING")
print("=" * 80)

df = pd.read_csv(input_file)

df["time"] = pd.to_datetime(df["time"])

print("\nRows:", len(df))


# --------------------------------------------------
# MODEL FEATURES
# --------------------------------------------------

feature_columns = [
    "density",
    "solar_wind_speed",
    "thermal_speed",

    "density_rate",
    "solar_wind_speed_rate",
    "thermal_speed_rate",

    "density_rolling_mean",
    "density_rolling_std",

    "solar_wind_speed_rolling_mean",
    "solar_wind_speed_rolling_std",

    "thermal_speed_rolling_mean",
    "thermal_speed_rolling_std"
]


X = df[feature_columns].copy()


# --------------------------------------------------
# STANDARDIZE FEATURES
# --------------------------------------------------

print("\nScaling features...")

scaler = StandardScaler()

X_scaled = scaler.fit_transform(X)


# --------------------------------------------------
# TRAIN ISOLATION FOREST
# --------------------------------------------------

print("Training Isolation Forest...")

model = IsolationForest(
    n_estimators=200,
    contamination=0.01,
    random_state=42,
    n_jobs=-1
)

model.fit(X_scaled)


# --------------------------------------------------
# ANOMALY SCORES
# --------------------------------------------------

# decision_function:
# higher = more normal
# lower  = more anomalous

decision_score = model.decision_function(X_scaled)

# Convert so that:
# higher = more anomalous

anomaly_score = -decision_score

prediction = model.predict(X_scaled)

# sklearn:
#  1  = normal
# -1  = anomaly

df["anomaly_score"] = anomaly_score

df["anomaly"] = (
    prediction == -1
)


# --------------------------------------------------
# SAVE MODEL + SCALER
# --------------------------------------------------

joblib.dump(
    model,
    model_file
)

joblib.dump(
    scaler,
    scaler_file
)


# --------------------------------------------------
# SAVE SCORED DATASET
# --------------------------------------------------

scored_file = (
    PROJECT_ROOT
    / "output"
    / "swis_scored_30_days.csv"
)

df.to_csv(
    scored_file,
    index=False
)


# --------------------------------------------------
# REPORT
# --------------------------------------------------

anomaly_count = int(
    df["anomaly"].sum()
)

anomaly_percentage = (
    anomaly_count / len(df) * 100
)

print("\n" + "=" * 80)
print("MODEL TRAINING COMPLETE")
print("=" * 80)

print("\nTraining rows:", len(df))

print("Features:", len(feature_columns))

print("Anomalies detected:", anomaly_count)

print(
    "Anomaly percentage:",
    f"{anomaly_percentage:.2f}%"
)

print("\nAnomaly score statistics:")

print(
    df["anomaly_score"].describe()
)

print("\nModel saved to:")
print(model_file)

print("\nScaler saved to:")
print(scaler_file)

print("\nScored dataset saved to:")
print(scored_file)