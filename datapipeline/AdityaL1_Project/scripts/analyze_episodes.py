import pandas as pd
from pathlib import Path


# --------------------------------------------------
# PROJECT PATH
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

input_file = (
    PROJECT_ROOT
    / "output"
    / "anomaly_episodes.csv"
)


# --------------------------------------------------
# LOAD
# --------------------------------------------------

df = pd.read_csv(input_file)

df["start_time"] = pd.to_datetime(df["start_time"])
df["end_time"] = pd.to_datetime(df["end_time"])


# --------------------------------------------------
# BASIC STATISTICS
# --------------------------------------------------

print("=" * 80)
print("ANOMALY EPISODE ANALYSIS")
print("=" * 80)

print("\nTotal episodes:", len(df))

print("\nEpisode point-count statistics:")
print(
    df["anomaly_points"].describe()
)

print("\nEpisode duration statistics (minutes):")
print(
    df["duration_minutes"].describe()
)


# --------------------------------------------------
# EPISODE SIZE CATEGORIES
# --------------------------------------------------

print("\n" + "=" * 80)
print("EPISODE SIZE CATEGORIES")
print("=" * 80)

print(
    "\n1 point:",
    (df["anomaly_points"] == 1).sum()
)

print(
    "2–4 points:",
    df["anomaly_points"].between(2, 4).sum()
)

print(
    "5–9 points:",
    df["anomaly_points"].between(5, 9).sum()
)

print(
    "10–19 points:",
    df["anomaly_points"].between(10, 19).sum()
)

print(
    "20+ points:",
    (df["anomaly_points"] >= 20).sum()
)


# --------------------------------------------------
# DURATION CATEGORIES
# --------------------------------------------------

print("\n" + "=" * 80)
print("DURATION CATEGORIES")
print("=" * 80)

print(
    "\n< 5 minutes:",
    (df["duration_minutes"] < 5).sum()
)

print(
    "5–10 minutes:",
    df["duration_minutes"].between(5, 10, inclusive="left").sum()
)

print(
    "10–30 minutes:",
    df["duration_minutes"].between(10, 30, inclusive="left").sum()
)

print(
    "30–60 minutes:",
    df["duration_minutes"].between(30, 60, inclusive="left").sum()
)

print(
    ">= 60 minutes:",
    (df["duration_minutes"] >= 60).sum()
)


# --------------------------------------------------
# LONG / STRONG CANDIDATES
# --------------------------------------------------

candidates = df[
    (df["anomaly_points"] >= 10)
    |
    (df["duration_minutes"] >= 10)
].copy()

print("\n" + "=" * 80)
print("CANDIDATE DISTURBANCE EPISODES")
print("=" * 80)

print(
    "\nNumber of candidates:",
    len(candidates)
)

print("\nTop candidates:")

print(
    candidates[
        [
            "start_time",
            "end_time",
            "anomaly_points",
            "duration_minutes",
            "peak_anomaly_score",
            "max_density",
            "max_solar_wind_speed",
            "min_solar_wind_speed",
            "max_thermal_speed"
        ]
    ]
    .sort_values(
        "peak_anomaly_score",
        ascending=False
    )
    .head(30)
    .to_string(index=False)
)