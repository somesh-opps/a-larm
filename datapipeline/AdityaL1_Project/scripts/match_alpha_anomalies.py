import pandas as pd
import numpy as np
from pathlib import Path


# ============================================================
# PATHS
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent

episodes_file = (
    PROJECT_ROOT
    / "output"
    / "anomaly_episodes_with_kp.csv"
)

alpha_file = (
    PROJECT_ROOT
    / "output"
    / "swis_alpha_ratio_30_days.csv"
)

output_dir = PROJECT_ROOT / "output" / "anomaly"
output_dir.mkdir(parents=True, exist_ok=True)

output_file = (
    output_dir
    / "episodes_with_kp_alpha.csv"
)


# ============================================================
# LOAD DATA
# ============================================================

print("=" * 80)
print("SWIS ANOMALY + Kp/ap + ALPHA/PROTON MATCHING")
print("=" * 80)

episodes = pd.read_csv(
    episodes_file,
    parse_dates=[
        "start_time",
        "end_time"
    ]
)

alpha = pd.read_csv(
    alpha_file,
    parse_dates=["time"]
)

print("\nEpisodes:", len(episodes))
print("Alpha/proton observations:", len(alpha))


# ============================================================
# ROBUST Z-SCORE
# ============================================================

ratio = alpha["alpha_proton_ratio"]

median = ratio.median()

mad = np.median(
    np.abs(ratio - median)
)

if mad == 0:
    alpha["alpha_ratio_z_score"] = 0.0
else:
    alpha["alpha_ratio_z_score"] = (
        0.6745 * (ratio - median) / mad
    )


# ============================================================
# MATCH EACH EPISODE
# ============================================================

results = []

for _, episode in episodes.iterrows():

    start = episode["start_time"]
    end = episode["end_time"]

    matched = alpha[
        (alpha["time"] >= start)
        & (alpha["time"] <= end)
    ]

    row = episode.to_dict()

    if len(matched) == 0:

        row["alpha_proton_ratio_mean"] = np.nan
        row["alpha_proton_ratio_median"] = np.nan
        row["alpha_proton_ratio_max"] = np.nan
        row["alpha_proton_ratio_min"] = np.nan
        row["alpha_proton_ratio_z_score"] = np.nan
        row["alpha_measurements"] = 0

    else:

        row["alpha_proton_ratio_mean"] = (
            matched["alpha_proton_ratio"].mean()
        )

        row["alpha_proton_ratio_median"] = (
            matched["alpha_proton_ratio"].median()
        )

        row["alpha_proton_ratio_max"] = (
            matched["alpha_proton_ratio"].max()
        )

        row["alpha_proton_ratio_min"] = (
            matched["alpha_proton_ratio"].min()
        )

        # Use median ratio for event-level z-score
        row["alpha_proton_ratio_z_score"] = (
            matched["alpha_ratio_z_score"].median()
        )

        row["alpha_measurements"] = len(matched)

    results.append(row)


# ============================================================
# CREATE DATAFRAME
# ============================================================

result = pd.DataFrame(results)


# ============================================================
# REPORT
# ============================================================

print("\nEpisodes processed:", len(result))

print(
    "Episodes with alpha/proton data:",
    result["alpha_measurements"].gt(0).sum()
)

print(
    "Episodes without alpha/proton data:",
    result["alpha_measurements"].eq(0).sum()
)


print("\nAlpha/proton ratio across matched episodes:")

print(
    result[
        "alpha_proton_ratio_median"
    ].describe()
)


# ============================================================
# TOP EPISODES
# ============================================================

print("\nTop episodes by alpha/proton ratio:")

display_columns = [
    "start_time",
    "end_time",
    "anomaly_points",
    "duration_minutes",
    "kp_max",
    "ap_max",
    "alpha_proton_ratio_median",
    "alpha_proton_ratio_max",
    "alpha_proton_ratio_z_score",
    "alpha_measurements"
]

print(
    result[
        display_columns
    ]
    .sort_values(
        "alpha_proton_ratio_z_score",
        ascending=False
    )
    .head(20)
    .to_string(index=False)
)


# ============================================================
# SAVE
# ============================================================

result.to_csv(
    output_file,
    index=False
)

print("\nSaved to:")
print(output_file)