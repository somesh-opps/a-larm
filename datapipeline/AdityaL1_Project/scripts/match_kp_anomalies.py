import pandas as pd
from pathlib import Path


# ============================================================
# PATHS
# ============================================================

project_root = Path(__file__).resolve().parent.parent

episode_path = (
    project_root
    / "output"
    / "anomaly_episodes.csv"
)

kp_path = (
    project_root
    / "output"
    / "kp_20260703_20260802.csv"
)

output_path = (
    project_root
    / "output"
    / "anomaly_episodes_with_kp.csv"
)


# ============================================================
# LOAD
# ============================================================

print("=" * 70)
print("SWIS ANOMALY + Kp/ap TEMPORAL MATCHING")
print("=" * 70)

episodes = pd.read_csv(
    episode_path,
    parse_dates=["start_time", "end_time"]
)

kp = pd.read_csv(
    kp_path,
    parse_dates=["time"]
)


print("\nEpisodes:", len(episodes))
print("Kp intervals:", len(kp))


# ============================================================
# DEFINE Kp INTERVAL END
# ============================================================

# Each GFZ Kp value represents a 3-hour interval.
kp["interval_end"] = (
    kp["time"] +
    pd.Timedelta(hours=3)
)


# ============================================================
# MATCH EACH ANOMALY EPISODE
# ============================================================

results = []

for _, episode in episodes.iterrows():

    start = episode["start_time"]
    end = episode["end_time"]

    # --------------------------------------------------------
    # Find Kp intervals that overlap the anomaly episode
    #
    # overlap condition:
    #
    # Kp start < episode end
    # AND
    # Kp end > episode start
    # --------------------------------------------------------

    matched = kp[
        (kp["time"] < end) &
        (kp["interval_end"] > start)
    ].copy()

    result = episode.to_dict()

    # --------------------------------------------------------
    # No matching Kp interval
    # --------------------------------------------------------

    if matched.empty:

        result.update({
            "kp_intervals": 0,
            "kp_max": None,
            "kp_mean": None,
            "kp_peak_time": None,
            "ap_max": None,
            "ap_mean": None,
            "daily_Ap": None
        })

        results.append(result)
        continue


    # --------------------------------------------------------
    # Kp statistics
    # --------------------------------------------------------

    peak_idx = matched["kp"].idxmax()

    result.update({

        "kp_intervals":
            len(matched),

        "kp_max":
            matched["kp"].max(),

        "kp_mean":
            matched["kp"].mean(),

        "kp_peak_time":
            matched.loc[peak_idx, "time"],

        "ap_max":
            matched["ap"].max(),

        "ap_mean":
            matched["ap"].mean(),

        "daily_Ap":
            matched["Ap"].iloc[0]
    })


    results.append(result)


# ============================================================
# CREATE RESULT DATAFRAME
# ============================================================

result_df = pd.DataFrame(results)


# ============================================================
# Kp ACTIVITY CLASSIFICATION
# ============================================================

def classify_kp(kp):

    if pd.isna(kp):
        return "NO DATA"

    if kp < 5:
        return "QUIET"

    elif kp < 6:
        return "ACTIVE"

    elif kp < 7:
        return "STORM"

    else:
        return "STRONG STORM"


result_df["geomagnetic_class"] = (
    result_df["kp_max"]
    .apply(classify_kp)
)


# ============================================================
# SAVE
# ============================================================

result_df.to_csv(
    output_path,
    index=False
)


# ============================================================
# REPORT
# ============================================================

print("\n" + "=" * 70)
print("Kp MATCHING COMPLETE")
print("=" * 70)

print("\nEpisodes processed:")
print(len(result_df))

print("\nEpisodes with Kp data:")
print(
    result_df["kp_max"]
    .notna()
    .sum()
)

print("\nGeomagnetic classification:")
print(
    result_df["geomagnetic_class"]
    .value_counts()
)


print("\nTop episodes by Kp:")

display_columns = [
    "start_time",
    "end_time",
    "anomaly_points",
    "duration_minutes",
    "peak_anomaly_score",
    "kp_max",
    "ap_max",
    "daily_Ap",
    "geomagnetic_class"
]

print(
    result_df
    .sort_values("kp_max", ascending=False)
    [display_columns]
    .head(20)
    .to_string(index=False)
)


print("\nSaved to:")
print(output_path)