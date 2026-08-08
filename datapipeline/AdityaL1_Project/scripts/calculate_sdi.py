from pathlib import Path
import pandas as pd
import numpy as np

# ============================================================
# SOLAR DISTURBANCE INDEX (SDI)
# Final production version
# ============================================================

print("=" * 80)
print("SOLAR DISTURBANCE INDEX CALCULATION")
print("=" * 80)

# ------------------------------------------------------------
# PATHS
# ------------------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

INPUT_FILE = (
    PROJECT_ROOT
    / "output"
    / "anomaly"
    / "episodes_with_kp_alpha_mag.csv"
)

OUTPUT_DIR = PROJECT_ROOT / "output" / "sdi"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

OUTPUT_FILE = OUTPUT_DIR / "solar_disturbance_index.csv"


# ------------------------------------------------------------
# LOAD DATA
# ------------------------------------------------------------

print("\nInput:")
print(INPUT_FILE)

if not INPUT_FILE.exists():
    print("\nERROR: Input file not found.")
    raise SystemExit

df = pd.read_csv(INPUT_FILE)

print("\nEpisodes loaded:", len(df))


# ------------------------------------------------------------
# REQUIRED COLUMNS
# ------------------------------------------------------------

required_columns = [
    "start_time",
    "end_time",
    "anomaly_points",
    "duration_minutes",
    "peak_anomaly_score",
    "kp_max",
    "ap_max",
    "alpha_proton_ratio_median",
    "alpha_proton_ratio_z_score",
    "bz_gsm_median",
    "bz_gsm_min",
    "bz_gsm_z_score_min",
]

missing_columns = [
    column
    for column in required_columns
    if column not in df.columns
]

if missing_columns:

    print("\nERROR: Missing required columns:")

    for column in missing_columns:
        print(" -", column)

    raise SystemExit


# ------------------------------------------------------------
# NUMERIC CONVERSION
# ------------------------------------------------------------

numeric_columns = [
    "peak_anomaly_score",
    "kp_max",
    "ap_max",
    "alpha_proton_ratio_median",
    "alpha_proton_ratio_z_score",
    "bz_gsm_median",
    "bz_gsm_min",
    "bz_gsm_z_score_min",
]

for column in numeric_columns:

    df[column] = pd.to_numeric(
        df[column],
        errors="coerce"
    )


# ============================================================
# COMPONENT 1 — SWIS ANOMALY
# ============================================================

# peak_anomaly_score is already the anomaly score produced
# by the SWIS Isolation Forest pipeline.
#
# We normalize it safely using the observed dataset maximum.
#
# If the score is unavailable, this component remains NaN.

swis_max = df["peak_anomaly_score"].max()

if pd.notna(swis_max) and swis_max > 0:

    df["swis_component"] = (
        df["peak_anomaly_score"] / swis_max
    ).clip(0, 1)

else:

    df["swis_component"] = np.nan


# ============================================================
# COMPONENT 2 — GEOMAGNETIC ACTIVITY
# ============================================================

# Kp maximum:
# conventional range = 0 to 9

kp_component = (
    df["kp_max"] / 9.0
).clip(0, 1)


# ap:
# 400 used as a practical high-activity reference.

ap_component = (
    df["ap_max"] / 400.0
).clip(0, 1)


# Combine Kp and ap.
#
# Kp receives slightly higher weight because it is the primary
# geomagnetic disturbance classification index.

df["geomagnetic_component"] = (
    0.60 * kp_component
    + 0.40 * ap_component
)

# If both Kp and ap are missing, component must remain missing.

both_missing = (
    df["kp_max"].isna()
    & df["ap_max"].isna()
)

df.loc[
    both_missing,
    "geomagnetic_component"
] = np.nan

df["geomagnetic_component"] = (
    df["geomagnetic_component"]
    .clip(0, 1)
)


# ============================================================
# COMPONENT 3 — ALPHA/PROTON COMPOSITION
# ============================================================

# Alpha/proton z-score represents deviation from the normal
# composition distribution.
#
# |z| >= 3 is treated as a strong composition anomaly.

df["composition_component"] = (
    df["alpha_proton_ratio_z_score"]
    .abs()
    / 3.0
).clip(0, 1)


# ============================================================
# COMPONENT 4 — MAGNETIC DISTURBANCE
# ============================================================

# Southward Bz is represented by negative Bz.
#
# Only the southward component contributes to the disturbance
# score.
#
# Bz <= -20 nT is treated as a strong disturbance reference.

southward_bz = (
    -df["bz_gsm_min"]
).clip(lower=0)

df["magnetic_component"] = (
    southward_bz / 20.0
).clip(0, 1)


# ============================================================
# DATA AVAILABILITY
# ============================================================

component_columns = [
    "swis_component",
    "geomagnetic_component",
    "composition_component",
    "magnetic_component",
]

# Number of available physical components.

df["available_components"] = (
    df[component_columns]
    .notna()
    .sum(axis=1)
)

# Four components are possible.

df["data_coverage"] = (
    df["available_components"] / 4.0
)


# ============================================================
# WEIGHTS
# ============================================================

WEIGHTS = {
    "swis_component": 0.35,
    "geomagnetic_component": 0.25,
    "composition_component": 0.20,
    "magnetic_component": 0.20,
}


# ============================================================
# WEIGHTED SDI
# ============================================================

# We calculate the weighted average ONLY from components that
# are actually available.
#
# This prevents missing MAG/alpha/SWIS data from producing
# UNKNOWN SDI values.

weighted_sum = pd.Series(
    0.0,
    index=df.index
)

available_weight = pd.Series(
    0.0,
    index=df.index
)

for component, weight in WEIGHTS.items():

    available = df[component].notna()

    weighted_sum.loc[available] += (
        df.loc[available, component] * weight
    )

    available_weight.loc[available] += weight


# Weighted average of available components.

df["sdi"] = np.where(
    available_weight > 0,
    weighted_sum / available_weight,
    np.nan
)

# Convert 0–1 to 0–100.

df["sdi"] = (
    df["sdi"] * 100
).clip(0, 100)


# ============================================================
# SDI CLASSIFICATION
# ============================================================

def classify_sdi(score):

    if pd.isna(score):
        return "UNKNOWN"

    if score < 20:
        return "QUIET"

    elif score < 40:
        return "MILD"

    elif score < 60:
        return "MODERATE"

    elif score < 80:
        return "SEVERE"

    else:
        return "EXTREME"


df["sdi_class"] = df["sdi"].apply(
    classify_sdi
)


# ============================================================
# EVENT EXPLANATION
# ============================================================

def generate_explanation(row):

    factors = []

    # --------------------------------------------------------
    # SWIS
    # --------------------------------------------------------

    if (
        pd.notna(row["swis_component"])
        and row["swis_component"] >= 0.50
    ):
        factors.append(
            "strong SWIS plasma anomaly"
        )

    # --------------------------------------------------------
    # GEOMAGNETIC
    # --------------------------------------------------------

    if (
        pd.notna(row["geomagnetic_component"])
        and row["geomagnetic_component"] >= 0.50
    ):
        factors.append(
            "strong geomagnetic activity"
        )

    # --------------------------------------------------------
    # COMPOSITION
    # --------------------------------------------------------

    if (
        pd.notna(row["composition_component"])
        and row["composition_component"] >= 0.50
    ):
        factors.append(
            "significant alpha/proton composition change"
        )

    # --------------------------------------------------------
    # MAGNETIC
    # --------------------------------------------------------

    if (
        pd.notna(row["magnetic_component"])
        and row["magnetic_component"] >= 0.50
    ):
        factors.append(
            "strong southward magnetic-field disturbance"
        )

    # --------------------------------------------------------
    # FALLBACK
    # --------------------------------------------------------

    if not factors:

        if row["available_components"] > 0:
            return (
                "Weak or moderate multi-parameter "
                "disturbance signature."
            )

        return "Insufficient physical data."


    return "; ".join(factors) + "."


df["event_explanation"] = df.apply(
    generate_explanation,
    axis=1
)


# ============================================================
# DATA QUALITY LABEL
# ============================================================

def coverage_label(coverage):

    if coverage >= 1.0:
        return "FULL"

    elif coverage >= 0.75:
        return "HIGH"

    elif coverage >= 0.50:
        return "PARTIAL"

    elif coverage > 0:
        return "LOW"

    return "NONE"


df["data_quality"] = df[
    "data_coverage"
].apply(
    coverage_label
)


# ============================================================
# ROUND OUTPUT VALUES
# ============================================================

round_columns = [
    "sdi",
    "swis_component",
    "geomagnetic_component",
    "composition_component",
    "magnetic_component",
    "data_coverage",
]

for column in round_columns:

    df[column] = df[column].round(4)


# ============================================================
# SORT BY SDI
# ============================================================

df = df.sort_values(
    "sdi",
    ascending=False,
    na_position="last"
).reset_index(drop=True)


# ============================================================
# SAVE
# ============================================================

df.to_csv(
    OUTPUT_FILE,
    index=False
)


# ============================================================
# FINAL REPORT
# ============================================================

print("\n" + "=" * 80)
print("SDI CALCULATION COMPLETE")
print("=" * 80)

print("\nTotal episodes:", len(df))

print("\nSDI statistics:")

print(
    df["sdi"].describe()
)


print("\nSDI classification:")

print(
    df["sdi_class"].value_counts()
)


print("\nData quality:")

print(
    df["data_quality"].value_counts()
)


print("\nComponent availability:")

print(
    df["available_components"]
    .value_counts()
    .sort_index()
)


print("\nTop 15 events:")

display_columns = [
    "start_time",
    "end_time",
    "sdi",
    "sdi_class",
    "data_quality",
    "kp_max",
    "ap_max",
    "alpha_proton_ratio_median",
    "bz_gsm_min",
    "event_explanation",
]

print(
    df[
        display_columns
    ]
    .head(15)
    .to_string(index=False)
)


print("\nSaved to:")
print(OUTPUT_FILE)

print("\n" + "=" * 80)
print("BACKEND-READY SDI DATASET CREATED")
print("=" * 80)