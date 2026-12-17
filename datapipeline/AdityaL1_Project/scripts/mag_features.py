import netCDF4
from pathlib import Path
import pandas as pd
import numpy as np

# ============================================================
# FOLDERS
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent

# MAG files downloaded by the PRADAN utility
data_root = PROJECT_ROOT / "pradan1.issdc.gov.in"

# Output folder
output_dir = PROJECT_ROOT / "output" / "mag"
output_dir.mkdir(parents=True, exist_ok=True)

output_file = output_dir / "mag_30_days.csv"


# ============================================================
# FIND MAG FILES
# ============================================================

mag_files = sorted(
    data_root.rglob("L2_AL1_MAG_*.nc")
)

print("=" * 80)
print("ADITYA-L1 MAG DATA EXTRACTION")
print("=" * 80)

print("\nMAG files found:", len(mag_files))

if len(mag_files) == 0:
    print("\nERROR: No MAG NetCDF files found.")
    raise SystemExit

if len(mag_files) != 31:
    print("\nWARNING: Expected 31 files.")


# ============================================================
# PROCESS FILES
# ============================================================

all_data = []

for number, mag_path in enumerate(mag_files, start=1):

    print("\n" + "-" * 80)
    print(f"Processing {number}/{len(mag_files)}")
    print(mag_path.name)

    try:

        # ----------------------------------------------------
        # OPEN NETCDF
        # ----------------------------------------------------

        ds = netCDF4.Dataset(mag_path, "r")

        # ----------------------------------------------------
        # READ VARIABLES
        # ----------------------------------------------------

        time_raw = ds.variables["time"][:]

        bx_gsm = ds.variables["Bx_gsm"][:]
        by_gsm = ds.variables["By_gsm"][:]
        bz_gsm = ds.variables["Bz_gsm"][:]

        bz_gsm_error = ds.variables["Bz_gsm_error"][:]

        quality_flag = ds.variables[
            "Quality_flag_10s_data"
        ][:]

        ds.close()

        # ----------------------------------------------------
        # CONVERT MASKED ARRAYS TO NUMPY ARRAYS
        # ----------------------------------------------------

        time_raw = np.asarray(
            np.ma.filled(time_raw, np.nan),
            dtype=float
        )

        bx_gsm = np.asarray(
            np.ma.filled(bx_gsm, np.nan),
            dtype=float
        )

        by_gsm = np.asarray(
            np.ma.filled(by_gsm, np.nan),
            dtype=float
        )

        bz_gsm = np.asarray(
            np.ma.filled(bz_gsm, np.nan),
            dtype=float
        )

        bz_gsm_error = np.asarray(
            np.ma.filled(bz_gsm_error, np.nan),
            dtype=float
        )

        quality_flag = np.asarray(
            np.ma.filled(quality_flag, np.nan),
            dtype=float
        )

        # ----------------------------------------------------
        # CONVERT UNIX TIME TO DATETIME
        # ----------------------------------------------------

        time = pd.to_datetime(
            time_raw,
            unit="s",
            errors="coerce"
        )

        # ----------------------------------------------------
        # CREATE DATAFRAME
        # ----------------------------------------------------

        df = pd.DataFrame({
            "time": time,
            "bx_gsm": bx_gsm,
            "by_gsm": by_gsm,
            "bz_gsm": bz_gsm,
            "bz_gsm_error": bz_gsm_error,
            "quality_flag": quality_flag
        })

        # ----------------------------------------------------
        # REMOVE INFINITE VALUES
        # ----------------------------------------------------

        df = df.replace(
            [np.inf, -np.inf],
            np.nan
        )

        # ----------------------------------------------------
        # REMOVE INVALID / FILL VALUES
        #
        # Aditya-L1 MAG data contains -9999 as an invalid
        # / fill value in the magnetic-field measurements.
        # ----------------------------------------------------

        for column in [
            "bx_gsm",
            "by_gsm",
            "bz_gsm"
        ]:

            df.loc[
                df[column] <= -9000,
                column
            ] = np.nan

        # ----------------------------------------------------
        # REMOVE INVALID TIME
        # ----------------------------------------------------

        df = df.dropna(
            subset=["time"]
        )

        # ----------------------------------------------------
        # REMOVE ROWS WITH INVALID MAGNETIC FIELD
        # ----------------------------------------------------

        before = len(df)

        df = df.dropna(
            subset=[
                "bx_gsm",
                "by_gsm",
                "bz_gsm"
            ]
        )

        after = len(df)

        print(
            f"Valid rows: {after:,} "
            f"(removed {before - after:,})"
        )

        # ----------------------------------------------------
        # ADD TO MASTER LIST
        # ----------------------------------------------------

        all_data.append(df)

    except Exception as e:

        print("ERROR processing file:")
        print(e)


# ============================================================
# COMBINE ALL FILES
# ============================================================

print("\n" + "=" * 80)
print("COMBINING MAG DATA")
print("=" * 80)

if len(all_data) == 0:

    print("ERROR: No MAG data was processed.")
    raise SystemExit


combined = pd.concat(
    all_data,
    ignore_index=True
)


# ============================================================
# SORT CHRONOLOGICALLY
# ============================================================

combined["time"] = pd.to_datetime(
    combined["time"]
)

combined = combined.sort_values(
    "time"
).reset_index(drop=True)


# ============================================================
# REMOVE DUPLICATE TIMESTAMPS
# ============================================================

before_duplicates = len(combined)

combined = combined.drop_duplicates(
    subset=["time"]
).reset_index(drop=True)

duplicates_removed = (
    before_duplicates - len(combined)
)


# ============================================================
# CALCULATE BZ GSM Z-SCORE
# ============================================================

bz_mean = combined["bz_gsm"].mean()

bz_std = combined["bz_gsm"].std()

if bz_std == 0 or np.isnan(bz_std):

    print(
        "\nERROR: Invalid Bz GSM standard deviation."
    )

    raise SystemExit


combined["bz_gsm_z_score"] = (
    (combined["bz_gsm"] - bz_mean)
    / bz_std
)


# ============================================================
# FINAL COLUMN ORDER
# ============================================================

combined = combined[
    [
        "time",
        "bx_gsm",
        "by_gsm",
        "bz_gsm",
        "bz_gsm_error",
        "quality_flag",
        "bz_gsm_z_score"
    ]
]


# ============================================================
# SAVE
# ============================================================

combined.to_csv(
    output_file,
    index=False
)


# ============================================================
# FINAL REPORT
# ============================================================

print("\n" + "=" * 80)
print("MAG PROCESSING COMPLETE")
print("=" * 80)

print("\nTotal rows:", len(combined))

print(
    "Duplicate timestamps removed:",
    duplicates_removed
)

print("\nColumns:")
print(combined.columns.tolist())

print("\nTime range:")
print("Start:", combined["time"].min())
print("End  :", combined["time"].max())

print("\nBz GSM statistics:")
print(combined["bz_gsm"].describe())

print("\nBz GSM z-score statistics:")
print(combined["bz_gsm_z_score"].describe())

print("\nMissing values:")
print(combined.isna().sum())

print("\nSaved to:")
print(output_file)