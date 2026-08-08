import pandas as pd
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

csv_path = PROJECT_ROOT.parent / "output" / "swis_all_30_days_clean.csv"

df = pd.read_csv(csv_path)

df["time"] = pd.to_datetime(df["time"])

print("=" * 80)
print("30-DAY SWIS DATASET VERIFICATION")
print("=" * 80)

print("\nTotal rows:", len(df))

print("\nColumns:")
print(df.columns.tolist())

print("\nData types:")
print(df.dtypes)

print("\nMissing values:")
print(df.isna().sum())

print("\nDuplicate timestamps:")
print(df["time"].duplicated().sum())

print("\nTime range:")
print("Start:", df["time"].min())
print("End  :", df["time"].max())

print("\nRows per day:")
print(
    df["time"]
    .dt.date
    .value_counts()
    .sort_index()
)

print("\nBasic statistics:")
print(
    df[
        [
            "density",
            "solar_wind_speed",
            "thermal_speed"
        ]
    ].describe()
)