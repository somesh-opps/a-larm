import cdflib
from pathlib import Path
import pandas as pd
import numpy as np

# --------------------------------------------------
# FOLDERS
# --------------------------------------------------

# All downloaded CDF files
PROJECT_ROOT = Path(__file__).resolve().parent.parent

data_root = PROJECT_ROOT / "data" / "raw"

# Where the final combined CSV will be saved
output_dir = Path("../output")
output_dir.mkdir(parents=True, exist_ok=True)

output_file = output_dir / "swis_all_30_days_clean.csv"


# --------------------------------------------------
# FIND ALL BLK CDF FILES
# --------------------------------------------------

cdf_files = sorted(
    data_root.rglob("AL1_ASW91_L2_BLK_*.cdf")
)

print("=" * 80)
print("SWIS BLK BATCH PROCESSING")
print("=" * 80)

print("\nCDF files found:", len(cdf_files))

if len(cdf_files) == 0:
    print("\nERROR: No BLK CDF files found.")
    raise SystemExit

if len(cdf_files) != 30:
    print("\nWARNING: Expected 30 files.")


# --------------------------------------------------
# PROCESS EACH FILE
# --------------------------------------------------

all_data = []

FILL_VALUE = -1e31

for number, cdf_path in enumerate(cdf_files, start=1):

    print("\n" + "-" * 80)
    print(f"Processing {number}/{len(cdf_files)}")
    print(cdf_path.name)

    try:

        # Open CDF
        cdf = cdflib.CDF(cdf_path)

        # Read variables
        epoch = cdf.varget(
            "epoch_for_cdf_mod"
        ).astype(float)

        density = cdf.varget(
            "proton_density"
        ).astype(float)

        speed = cdf.varget(
            "proton_bulk_speed"
        ).astype(float)

        thermal = cdf.varget(
            "proton_thermal"
        ).astype(float)

        # --------------------------------------------------
        # REPLACE INVALID SWIS VALUES
        # --------------------------------------------------

        density[density == FILL_VALUE] = np.nan
        speed[speed == FILL_VALUE] = np.nan
        thermal[thermal == FILL_VALUE] = np.nan

        # --------------------------------------------------
        # CONVERT TIME
        # --------------------------------------------------

        time = cdflib.cdfepoch.to_datetime(epoch)

        # --------------------------------------------------
        # CREATE DATAFRAME
        # --------------------------------------------------

        df = pd.DataFrame({
            "time": time,
            "density": density,
            "solar_wind_speed": speed,
            "thermal_speed": thermal
        })

        # --------------------------------------------------
        # REMOVE ROWS WITH MISSING VALUES
        # --------------------------------------------------

        before = len(df)

        df = df.dropna(
            subset=[
                "density",
                "solar_wind_speed",
                "thermal_speed"
            ]
        )

        after = len(df)

        print(
            f"Valid rows: {after:,} "
            f"(removed {before - after:,})"
        )

        # Add to master list
        all_data.append(df)

    except Exception as e:

        print("ERROR processing file:")
        print(e)


# --------------------------------------------------
# COMBINE ALL DAYS
# --------------------------------------------------

print("\n" + "=" * 80)
print("COMBINING DATA")
print("=" * 80)

if len(all_data) == 0:
    print("ERROR: No data was processed.")
    raise SystemExit

combined = pd.concat(
    all_data,
    ignore_index=True
)

# Convert time to datetime
combined["time"] = pd.to_datetime(
    combined["time"]
)

# Sort chronologically
combined = combined.sort_values(
    "time"
).reset_index(drop=True)


# --------------------------------------------------
# REMOVE DUPLICATE TIMESTAMPS
# --------------------------------------------------

before_duplicates = len(combined)

combined = combined.drop_duplicates(
    subset=["time"]
).reset_index(drop=True)

duplicates_removed = (
    before_duplicates - len(combined)
)


# --------------------------------------------------
# SAVE
# --------------------------------------------------

combined.to_csv(
    output_file,
    index=False
)


# --------------------------------------------------
# FINAL REPORT
# --------------------------------------------------

print("\n" + "=" * 80)
print("BATCH PROCESSING COMPLETE")
print("=" * 80)

print("\nFiles processed:", len(all_data))

print("Total valid rows:", len(combined))

print("Duplicate timestamps removed:", duplicates_removed)

print("\nColumns:")
print(combined.columns.tolist())

print("\nTime range:")
print("Start:", combined["time"].min())
print("End  :", combined["time"].max())

print("\nMissing values:")
print(combined.isna().sum())

print("\nSaved to:")
print(output_file)