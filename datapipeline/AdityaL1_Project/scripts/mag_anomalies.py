from pathlib import Path
import pandas as pd
import numpy as np


# ============================================================
# PATHS
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent

episodes_file = (
    PROJECT_ROOT
    / "output"
    / "anomaly"
    / "episodes_with_kp_alpha.csv"
)

mag_file = (
    PROJECT_ROOT
    / "output"
    / "mag"
    / "mag_30_days.csv"
)

output_dir = (
    PROJECT_ROOT
    / "output"
    / "anomaly"
)

output_dir.mkdir(
    parents=True,
    exist_ok=True
)

output_file = (
    output_dir
    / "episodes_with_kp_alpha_mag.csv"
)


# ============================================================
# LOAD DATA
# ============================================================

print("=" * 80)
print("SWIS ANOMALY + Kp/ap + ALPHA/PROTON + MAG MATCHING")
print("=" * 80)


episodes = pd.read_csv(
    episodes_file,
    parse_dates=[
        "start_time",
        "end_time"
    ]
)

mag = pd.read_csv(
    mag_file,
    parse_dates=["time"]
)


print("\nEpisodes:", len(episodes))

print(
    "MAG observations:",
    len(mag)
)


# ============================================================
# PREPARE MAG DATA
# ============================================================

mag = mag.sort_values(
    "time"
).reset_index(drop=True)


# ============================================================
# MATCH MAG OBSERVATIONS TO EACH EPISODE
# ============================================================

results = []

for index, episode in episodes.iterrows():

    start = episode["start_time"]
    end = episode["end_time"]

    # MAG observations inside anomaly episode
    matched = mag[
        (mag["time"] >= start)
        &
        (mag["time"] <= end)
    ]

    row = episode.to_dict()

    # --------------------------------------------------------
    # NO MAG DATA
    # --------------------------------------------------------

    if len(matched) == 0:

        row["bz_gsm_median"] = np.nan
        row["bz_gsm_mean"] = np.nan
        row["bz_gsm_min"] = np.nan
        row["bz_gsm_max"] = np.nan

        row["bz_gsm_z_score_median"] = np.nan
        row["bz_gsm_z_score_min"] = np.nan
        row["bz_gsm_z_score_max"] = np.nan

        row["mag_measurements"] = 0

    # --------------------------------------------------------
    # MAG DATA AVAILABLE
    # --------------------------------------------------------

    else:

        bz = matched["bz_gsm"]
        bz_z = matched["bz_gsm_z_score"]

        row["bz_gsm_median"] = bz.median()
        row["bz_gsm_mean"] = bz.mean()
        row["bz_gsm_min"] = bz.min()
        row["bz_gsm_max"] = bz.max()

        row["bz_gsm_z_score_median"] = bz_z.median()
        row["bz_gsm_z_score_min"] = bz_z.min()
        row["bz_gsm_z_score_max"] = bz_z.max()

        row["mag_measurements"] = len(matched)

    results.append(row)


# ============================================================
# CREATE FINAL DATAFRAME
# ============================================================

final_df = pd.DataFrame(results)


# ============================================================
# MAG MATCHING SUMMARY
# ============================================================

with_mag = (
    final_df["mag_measurements"] > 0
).sum()

without_mag = (
    final_df["mag_measurements"] == 0
).sum()


print("\nEpisodes processed:", len(final_df))

print(
    "Episodes with MAG data:",
    with_mag
)

print(
    "Episodes without MAG data:",
    without_mag
)


# ============================================================
# BZ STATISTICS
# ============================================================

matched_bz = final_df[
    final_df["mag_measurements"] > 0
]["bz_gsm_median"]


if len(matched_bz) > 0:

    print(
        "\nBz GSM median across matched episodes:"
    )

    print(
        matched_bz.describe()
    )


# ============================================================
# TOP NEGATIVE BZ EPISODES
# ============================================================

print("\nTop episodes by strongest negative Bz:")

top_bz = final_df.sort_values(
    "bz_gsm_min",
    ascending=True
).head(20)

print(
    top_bz[
        [
            "start_time",
            "end_time",
            "anomaly_points",
            "duration_minutes",
            "kp_max",
            "ap_max",
            "alpha_proton_ratio_median",
            "bz_gsm_median",
            "bz_gsm_min",
            "bz_gsm_z_score_min",
            "mag_measurements"
        ]
    ].to_string(index=False)
)


# ============================================================
# SAVE
# ============================================================

final_df.to_csv(
    output_file,
    index=False
)


print("\nSaved to:")
print(output_file)