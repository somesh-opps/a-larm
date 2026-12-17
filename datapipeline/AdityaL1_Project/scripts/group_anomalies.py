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

output_file = (
    PROJECT_ROOT
    / "output"
    / "anomaly_episodes.csv"
)


# --------------------------------------------------
# LOAD DATA
# --------------------------------------------------

df = pd.read_csv(input_file)

df["time"] = pd.to_datetime(df["time"])

# Keep only anomalies
anomalies = (
    df[df["anomaly"] == True]
    .copy()
    .sort_values("time")
    .reset_index(drop=True)
)

print("=" * 80)
print("GROUPING SWIS ANOMALIES INTO EPISODES")
print("=" * 80)

print("\nTotal anomaly points:", len(anomalies))


# --------------------------------------------------
# TIME GAP BETWEEN ANOMALIES
# --------------------------------------------------

anomalies["gap_seconds"] = (
    anomalies["time"]
    .diff()
    .dt.total_seconds()
)

# If two anomaly points are more than 10 minutes apart,
# start a new episode.

MAX_EPISODE_GAP = 600

anomalies["new_episode"] = (
    anomalies["gap_seconds"] > MAX_EPISODE_GAP
)

# First anomaly starts episode 1
anomalies.loc[0, "new_episode"] = True

anomalies["episode_id"] = (
    anomalies["new_episode"]
    .cumsum()
)


# --------------------------------------------------
# SUMMARIZE EPISODES
# --------------------------------------------------

episodes = (
    anomalies
    .groupby("episode_id")
    .agg(
        start_time=("time", "min"),
        end_time=("time", "max"),
        anomaly_points=("time", "count"),
        peak_anomaly_score=("anomaly_score", "max"),
        max_density=("density", "max"),
        max_solar_wind_speed=("solar_wind_speed", "max"),
        min_solar_wind_speed=("solar_wind_speed", "min"),
        max_thermal_speed=("thermal_speed", "max"),
        min_thermal_speed=("thermal_speed", "min")
    )
    .reset_index()
)


# --------------------------------------------------
# DURATION
# --------------------------------------------------

episodes["duration_minutes"] = (
    (
        episodes["end_time"]
        - episodes["start_time"]
    )
    .dt.total_seconds()
    / 60
)


# --------------------------------------------------
# SORT BY STRENGTH
# --------------------------------------------------

episodes = episodes.sort_values(
    "peak_anomaly_score",
    ascending=False
).reset_index(drop=True)


# --------------------------------------------------
# SAVE
# --------------------------------------------------

episodes.to_csv(
    output_file,
    index=False
)


# --------------------------------------------------
# REPORT
# --------------------------------------------------

print("\nTotal anomaly episodes:", len(episodes))

print("\nTop 20 anomaly episodes:")

print(
    episodes.head(20).to_string(index=False)
)

print("\nSaved to:")
print(output_file)