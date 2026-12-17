import cdflib
from pathlib import Path
import pandas as pd
import numpy as np


# ============================================================
# FOLDERS
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent

data_root = PROJECT_ROOT / "data" / "raw"

output_dir = PROJECT_ROOT / "output"
output_dir.mkdir(parents=True, exist_ok=True)

output_file = output_dir / "swis_alpha_ratio_30_days.csv"


# ============================================================
# FIND BLK CDF FILES
# ============================================================

cdf_files = sorted(
    data_root.rglob("AL1_ASW91_L2_BLK_*.cdf")
)

print("=" * 80)
print("SWIS ALPHA/PROTON RATIO EXTRACTION")
print("=" * 80)

print("\nCDF files found:", len(cdf_files))

if len(cdf_files) == 0:
    print("\nERROR: No BLK CDF files found.")
    raise SystemExit

if len(cdf_files) != 30:
    print("\nWARNING: Expected 30 files.")


# ============================================================
# PROCESS FILES
# ============================================================

all_data = []

FILL_VALUE = -1e31

for number, cdf_path in enumerate(cdf_files, start=1):

    print("\n" + "-" * 80)
    print(f"Processing {number}/{len(cdf_files)}")
    print(cdf_path.name)

    try:

        cdf = cdflib.CDF(cdf_path)

        # ----------------------------------------------------
        # READ VARIABLES
        # ----------------------------------------------------

        epoch = cdf.varget(
            "epoch_for_cdf_mod"
        ).astype(float)

        proton_density = cdf.varget(
            "proton_density"
        ).astype(float)

        alpha_density = cdf.varget(
            "alpha_density"
        ).astype(float)

        # ----------------------------------------------------
        # REPLACE INVALID VALUES
        # ----------------------------------------------------

        proton_density[
            proton_density == FILL_VALUE
        ] = np.nan

        alpha_density[
            alpha_density == FILL_VALUE
        ] = np.nan

        # ----------------------------------------------------
        # CONVERT TIME
        # ----------------------------------------------------

        time = cdflib.cdfepoch.to_datetime(epoch)

        # ----------------------------------------------------
        # CREATE DATAFRAME
        # ----------------------------------------------------

        df = pd.DataFrame({
            "time": time,
            "proton_density": proton_density,
            "alpha_density": alpha_density
        })

        # ----------------------------------------------------
        # REMOVE INVALID DATA
        # ----------------------------------------------------

        before = len(df)

        df = df.dropna(
            subset=[
                "proton_density",
                "alpha_density"
            ]
        )

        # Proton density must be positive
        df = df[
            df["proton_density"] > 0
        ]

        # Alpha density cannot be negative
        df = df[
            df["alpha_density"] >= 0
        ]

        # ----------------------------------------------------
        # CALCULATE ALPHA/PROTON RATIO
        # ----------------------------------------------------

        df["alpha_proton_ratio"] = (
            df["alpha_density"]
            / df["proton_density"]
        )

        # Remove invalid ratios
        df = df.replace(
            [np.inf, -np.inf],
            np.nan
        )

        df = df.dropna(
            subset=["alpha_proton_ratio"]
        )

        after = len(df)

        print(
            f"Valid rows: {after:,} "
            f"(removed {before - after:,})"
        )

        all_data.append(df)

    except Exception as e:

        print("ERROR processing file:")
        print(e)


# ============================================================
# COMBINE
# ============================================================

print("\n" + "=" * 80)
print("COMBINING ALPHA/PROTON DATA")
print("=" * 80)

if len(all_data) == 0:
    print("ERROR: No data was processed.")
    raise SystemExit


combined = pd.concat(
    all_data,
    ignore_index=True
)


# ============================================================
# TIME
# ============================================================

combined["time"] = pd.to_datetime(
    combined["time"]
)

combined = combined.sort_values(
    "time"
).reset_index(drop=True)


# ============================================================
# REMOVE DUPLICATES
# ============================================================

before_duplicates = len(combined)

combined = combined.drop_duplicates(
    subset=["time"]
).reset_index(drop=True)

duplicates_removed = (
    before_duplicates - len(combined)
)


# ============================================================
# SAVE
# ============================================================

combined.to_csv(
    output_file,
    index=False
)


# ============================================================
# REPORT
# ============================================================

print("\n" + "=" * 80)
print("ALPHA/PROTON EXTRACTION COMPLETE")
print("=" * 80)

print("\nTotal rows:", len(combined))

print("\nColumns:")
print(combined.columns.tolist())

print("\nTime range:")
print("Start:", combined["time"].min())
print("End  :", combined["time"].max())

print("\nMissing values:")
print(combined.isna().sum())

print("\nAlpha/proton ratio statistics:")
print(
    combined["alpha_proton_ratio"].describe()
)

print("\nFirst 10 rows:")
print(
    combined.head(10).to_string(index=False)
)

print("\nDuplicate timestamps removed:",
      duplicates_removed)

print("\nSaved to:")
print(output_file)