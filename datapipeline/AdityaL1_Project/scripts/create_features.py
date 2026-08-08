import pandas as pd
import numpy as np
from pathlib import Path


# --------------------------------------------------
# PROJECT PATHS
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

input_file = (
    PROJECT_ROOT.parent
    / "output"
    / "swis_all_30_days_clean.csv"
)

output_file = (
    PROJECT_ROOT
    / "output"
    / "swis_features_30_days.csv"
)


# --------------------------------------------------
# LOAD DATA
# --------------------------------------------------

print("=" * 80)
print("SWIS FEATURE ENGINEERING")
print("=" * 80)

df = pd.read_csv(input_file)

df["time"] = pd.to_datetime(df["time"])

df = df.sort_values("time").reset_index(drop=True)

print("\nInput rows:", len(df))


# --------------------------------------------------
# TIME GAP
# --------------------------------------------------

df["time_gap_seconds"] = (
    df["time"]
    .diff()
    .dt.total_seconds()
)

print(
    "\nMedian time gap:",
    df["time_gap_seconds"].median(),
    "seconds"
)

print(
    "Maximum time gap:",
    df["time_gap_seconds"].max(),
    "seconds"
)


# --------------------------------------------------
# VARIABLES
# --------------------------------------------------

variables = [
    "density",
    "solar_wind_speed",
    "thermal_speed"
]


# --------------------------------------------------
# RATE OF CHANGE
# --------------------------------------------------

# Only calculate rates for reasonably close measurements.
# 60 seconds is deliberately conservative.

MAX_GAP = 60

for variable in variables:

    previous_value = df[variable].shift(1)

    value_change = (
        df[variable] - previous_value
    )

    time_change = df["time_gap_seconds"]

    rate = value_change / time_change

    # Do not calculate rates across large gaps
    rate[df["time_gap_seconds"] > MAX_GAP] = np.nan

    df[f"{variable}_rate"] = rate


# --------------------------------------------------
# ROLLING FEATURES
# --------------------------------------------------

# Number of recent observations
WINDOW = 60

for variable in variables:

    df[f"{variable}_rolling_mean"] = (
        df[variable]
        .rolling(
            window=WINDOW,
            min_periods=10
        )
        .mean()
    )

    df[f"{variable}_rolling_std"] = (
        df[variable]
        .rolling(
            window=WINDOW,
            min_periods=10
        )
        .std()
    )


# --------------------------------------------------
# SAVE
# --------------------------------------------------

df.to_csv(
    output_file,
    index=False
)


# --------------------------------------------------
# REPORT
# --------------------------------------------------

print("\nFeature columns created:")

for column in df.columns:
    print(" -", column)

print("\nFinal rows:", len(df))

print("\nMissing values:")
print(df.isna().sum())

print("\nSaved to:")
print(output_file)