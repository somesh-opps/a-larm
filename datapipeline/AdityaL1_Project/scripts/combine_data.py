import pandas as pd
from pathlib import Path

# Paths to the two daily datasets
file_1 = Path("../output/swis_20260802_clean.csv")
file_2 = Path("../output/swis_20260803_clean.csv")

# Read both files
df1 = pd.read_csv(file_1)
df2 = pd.read_csv(file_2)

# Combine them
df = pd.concat([df1, df2], ignore_index=True)

# Convert time from text to datetime
df["time"] = pd.to_datetime(df["time"])

# Sort chronologically
df = df.sort_values("time").reset_index(drop=True)

# Save combined dataset
output_path = Path("../output/swis_combined_20260802_20260803.csv")

df.to_csv(output_path, index=False)

# Show result
print("=" * 70)
print("COMBINED SWIS DATASET")
print("=" * 70)

print("\nAugust 2 rows:", len(df1))
print("August 3 rows:", len(df2))
print("Total rows:", len(df))

print("\nColumns:")
print(df.columns.tolist())

print("\nTime range:")
print(df["time"].min())
print("to")
print(df["time"].max())

print("\nMissing values:")
print(df.isna().sum())

print("\nFirst 5 rows:")
print(df.head())

print("\nLast 5 rows:")
print(df.tail())

print("\nSaved to:")
print(output_path)