import pandas as pd
from pathlib import Path

csv_path = Path("../output/swis_20260803_clean.csv")

df = pd.read_csv(csv_path)

print("=" * 70)
print("CSV VERIFICATION")
print("=" * 70)

print("\nShape:")
print(df.shape)

print("\nColumns:")
print(df.columns.tolist())

print("\nData types:")
print(df.dtypes)

print("\nMissing values:")
print(df.isna().sum())

print("\nFirst 5 rows:")
print(df.head())

print("\nLast 5 rows:")
print(df.tail())

print("\nBasic statistics:")
print(df[[
    "density",
    "solar_wind_speed",
    "thermal_speed"
]].describe())