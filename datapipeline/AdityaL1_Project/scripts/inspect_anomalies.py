import pandas as pd
from pathlib import Path


# --------------------------------------------------
# PROJECT PATH
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

input_file = (
    PROJECT_ROOT
    / "output"
    / "swis_scored_30_days.csv"
)


# --------------------------------------------------
# LOAD
# --------------------------------------------------

df = pd.read_csv(input_file)

df["time"] = pd.to_datetime(df["time"])


# --------------------------------------------------
# GET STRONGEST ANOMALIES
# --------------------------------------------------

strongest = (
    df
    .sort_values(
        "anomaly_score",
        ascending=False
    )
    .head(20)
)


# --------------------------------------------------
# DISPLAY
# --------------------------------------------------

print("=" * 100)
print("STRONGEST SWIS ANOMALIES")
print("=" * 100)

print(
    strongest[
        [
            "time",
            "density",
            "solar_wind_speed",
            "thermal_speed",
            "density_rate",
            "solar_wind_speed_rate",
            "thermal_speed_rate",
            "anomaly_score",
            "anomaly"
        ]
    ].to_string(index=False)
)


# --------------------------------------------------
# ANOMALY TIME RANGE
# --------------------------------------------------

anomalies = df[df["anomaly"] == True].copy()

print("\n" + "=" * 100)
print("ANOMALY SUMMARY")
print("=" * 100)

print("\nTotal anomalies:", len(anomalies))

print(
    "\nFirst anomaly:",
    anomalies["time"].min()
)

print(
    "Last anomaly:",
    anomalies["time"].max()
)