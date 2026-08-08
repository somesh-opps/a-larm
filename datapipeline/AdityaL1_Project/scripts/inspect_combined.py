import pandas as pd
from pathlib import Path

# Load combined dataset
csv_path = Path("../output/swis_combined_20260802_20260803.csv")

df = pd.read_csv(csv_path)

# Convert time
df["time"] = pd.to_datetime(df["time"])

print("=" * 80)
print("COMBINED SWIS DATA INSPECTION")
print("=" * 80)

print("\nTotal rows:", len(df))

print("\nTime range:")
print("Start:", df["time"].min())
print("End  :", df["time"].max())

print("\nNumber of measurements by date:")
print(df["time"].dt.date.value_counts().sort_index())

print("\nBasic statistics:")
print(
    df[
        ["density", "solar_wind_speed", "thermal_speed"]
    ].describe()
)

print("\nLargest time gaps:")

time_diff = df["time"].diff().dt.total_seconds()

print(time_diff.describe())

print("\nTop 10 largest gaps:")

print(
    time_diff.nlargest(10)
)

print("\nRows around the largest gap:")

largest_gap_index = time_diff.idxmax()

print(
    df.loc[
        max(0, largest_gap_index - 2):
        largest_gap_index + 2
    ]
)