import pandas as pd
from pathlib import Path


# --------------------------------------------------
# PROJECT PATHS
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

input_file = (
    PROJECT_ROOT
    / "output"
    / "swis_features_30_days.csv"
)

output_file = (
    PROJECT_ROOT
    / "output"
    / "swis_ml_ready.csv"
)


# --------------------------------------------------
# LOAD
# --------------------------------------------------

print("=" * 80)
print("PREPARING ML DATA")
print("=" * 80)

df = pd.read_csv(input_file)

df["time"] = pd.to_datetime(df["time"])

print("\nInput rows:", len(df))


# --------------------------------------------------
# FEATURES FOR ISOLATION FOREST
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


# --------------------------------------------------
# CHECK FEATURES
# --------------------------------------------------

print("\nFeatures used by model:")

for feature in feature_columns:
    print(" -", feature)


# --------------------------------------------------
# REMOVE ROWS WITH MISSING FEATURES
# --------------------------------------------------

before = len(df)

df_ml = df.dropna(
    subset=feature_columns
).copy()

after = len(df_ml)

removed = before - after


# --------------------------------------------------
# SAVE
# --------------------------------------------------

df_ml.to_csv(
    output_file,
    index=False
)


# --------------------------------------------------
# REPORT
# --------------------------------------------------

print("\n" + "=" * 80)
print("ML DATASET READY")
print("=" * 80)

print("\nOriginal rows:", before)

print("Rows removed:", removed)

print("ML-ready rows:", after)

print("\nMissing values in model features:")

print(
    df_ml[feature_columns]
    .isna()
    .sum()
)

print("\nTime range:")

print("Start:", df_ml["time"].min())
print("End  :", df_ml["time"].max())

print("\nSaved to:")

print(output_file)