import cdflib
from pathlib import Path
import pandas as pd
import numpy as np

# --------------------------------------------------
# 1. Locate the real SWIS BLK file
# --------------------------------------------------

cdf_path = Path(
    "../data/AL1_ASW91_L2_BLK_20260802_UNP_9999_999999_V02.cdf"
)

# --------------------------------------------------
# 2. Open CDF
# --------------------------------------------------

cdf = cdflib.CDF(cdf_path)

# --------------------------------------------------
# 3. Read variables
# --------------------------------------------------

epoch = cdf.varget("epoch_for_cdf_mod").astype(float)

density = cdf.varget("proton_density").astype(float)

speed = cdf.varget("proton_bulk_speed").astype(float)

thermal = cdf.varget("proton_thermal").astype(float)

# --------------------------------------------------
# 4. Replace SWIS fill values with NaN
# --------------------------------------------------

FILL_VALUE = -1e31

density[density == FILL_VALUE] = np.nan
speed[speed == FILL_VALUE] = np.nan
thermal[thermal == FILL_VALUE] = np.nan

# --------------------------------------------------
# 5. Convert CDF epoch to readable UTC time
# --------------------------------------------------

time = cdflib.cdfepoch.to_datetime(epoch)

# --------------------------------------------------
# 6. Create a DataFrame
# --------------------------------------------------

df = pd.DataFrame({
    "time": time,
    "density": density,
    "solar_wind_speed": speed,
    "thermal_speed": thermal
})

# --------------------------------------------------
# 7. Remove rows with missing measurements
# --------------------------------------------------

df = df.dropna(
    subset=[
        "density",
        "solar_wind_speed",
        "thermal_speed"
    ]
)

# --------------------------------------------------
# 8. Save CSV
# --------------------------------------------------

output_path = Path("../output/swis_20260802_clean.csv")

df.to_csv(output_path, index=False)

# --------------------------------------------------
# 9. Display result
# --------------------------------------------------

print("=" * 70)
print("SWIS DATASET CREATED")
print("=" * 70)

print("\nRows:", len(df))

print("\nColumns:")
print(df.columns.tolist())

print("\nFirst 10 rows:")
print(df.head(10))

print("\nSaved to:")
print(output_path)