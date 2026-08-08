import cdflib
from pathlib import Path
import numpy as np

cdf_path = Path("../data/AL1_ASW91_L2_BLK_20260803_UNP_9999_999999_V02.cdf")

cdf = cdflib.CDF(cdf_path)

# Read data
epoch = cdf.varget("epoch_for_cdf_mod").astype(float)
density = cdf.varget("proton_density").astype(float)

# SWIS fill value
FILL_VALUE = -1e31

# Mark invalid measurements
density[density == FILL_VALUE] = np.nan

# Find valid measurements
valid = ~np.isnan(density)

valid_epoch = epoch[valid]

# Convert CDF epoch to readable UTC time
readable_time = cdflib.cdfepoch.to_datetime(valid_epoch)

print("=" * 80)
print("SWIS TIME ANALYSIS")
print("=" * 80)

print("\nFirst 10 valid UTC timestamps:")
for t in readable_time[:10]:
    print(t)

print("\nLast 10 valid UTC timestamps:")
for t in readable_time[-10:]:
    print(t)

# Calculate time difference between consecutive valid measurements
time_diff_ms = np.diff(valid_epoch)

print("\nTime gap between consecutive valid measurements:")

print("Minimum gap (seconds):",
      np.min(time_diff_ms) / 1000)

print("Maximum gap (seconds):",
      np.max(time_diff_ms) / 1000)

print("Median gap (seconds):",
      np.median(time_diff_ms) / 1000)