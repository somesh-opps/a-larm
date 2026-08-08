import requests
import pandas as pd
from pathlib import Path


# ============================================================
# CONFIGURATION
# ============================================================

URL = "https://www-app3.gfz-potsdam.de/kp_index/Kp_ap_Ap_SN_F107_since_1932.txt"

OUTPUT_DIR = Path("output")
OUTPUT_DIR.mkdir(exist_ok=True)

RAW_FILE = OUTPUT_DIR / "kp_raw.txt"
CSV_FILE = OUTPUT_DIR / "kp_20260703_20260802.csv"


print("# GFZ Kp DATA DOWNLOAD")


# ============================================================
# DOWNLOAD
# ============================================================

response = requests.get(URL, timeout=60)
response.raise_for_status()

text = response.text

RAW_FILE.write_text(text, encoding="utf-8")

print("Downloaded successfully.")
print(f"Raw file saved to: {RAW_FILE}")


# ============================================================
# EXTRACT DATA LINES
# ============================================================

data_lines = []

for line in text.splitlines():

    line = line.strip()

    if not line or line.startswith("#"):
        continue

    parts = line.split()

    # GFZ data rows contain exactly 28 fields
    if len(parts) != 28:
        continue

    try:
        year = int(parts[0])
        month = int(parts[1])
        day = int(parts[2])

        if 1932 <= year <= 2100:
            data_lines.append(parts)

    except ValueError:
        continue


print(f"Data rows found: {len(data_lines)}")


# ============================================================
# PARSE GFZ FORMAT
# ============================================================
#
# Position:
#
# 0   year
# 1   month
# 2   day
# 3   days
# 4   days_m
# 5   Bsr
# 6   dB
#
# 7-14    Kp1-Kp8
# 15-22   ap1-ap8
#
# 23      Ap
# 24      SN
# 25      F10.7obs
# 26      F10.7adj
# 27      D
#
# ============================================================

records = []

for parts in data_lines:

    year = int(parts[0])
    month = int(parts[1])
    day = int(parts[2])

    date = pd.Timestamp(year=year, month=month, day=day)

    # Kp1-Kp8
    kp_values = [
        float(x) for x in parts[7:15]
    ]

    # ap1-ap8
    ap_values = [
        float(x) for x in parts[15:23]
    ]

    # Daily values
    Ap = float(parts[23])
    SN = float(parts[24])
    F107obs = float(parts[25])
    F107adj = float(parts[26])
    D = int(float(parts[27]))

    # Convert 8 three-hour intervals
    for interval in range(8):

        timestamp = date + pd.Timedelta(
            hours=interval * 3
        )

        records.append({
            "time": timestamp,
            "kp": kp_values[interval],
            "ap": ap_values[interval],
            "Ap": Ap,
            "SN": SN,
            "F107obs": F107obs,
            "F107adj": F107adj,
            "D": D
        })


# ============================================================
# CREATE DATAFRAME
# ============================================================

kp_df = pd.DataFrame(records)

kp_df = kp_df.sort_values("time").reset_index(drop=True)


# ============================================================
# SELECT SWIS PERIOD
# ============================================================

start_date = pd.Timestamp("2026-07-03 00:00:00")
end_date = pd.Timestamp("2026-08-02 23:59:59")

kp_df = kp_df[
    (kp_df["time"] >= start_date) &
    (kp_df["time"] <= end_date)
].copy()


# ============================================================
# INVALID VALUES
# ============================================================

kp_df["kp"] = kp_df["kp"].replace(-1, pd.NA)
kp_df["ap"] = kp_df["ap"].replace(-1, pd.NA)


# ============================================================
# SAVE
# ============================================================

kp_df.to_csv(
    CSV_FILE,
    index=False
)


# ============================================================
# VERIFICATION
# ============================================================

print()
print("# Kp DATASET CREATED")

print()
print(f"Rows: {len(kp_df)}")

print()
print("Time range:")
print("Start:", kp_df["time"].min())
print("End  :", kp_df["time"].max())

print()
print("Columns:")
print(list(kp_df.columns))

print()
print("First 10 rows:")
print(kp_df.head(10).to_string(index=False))

print()
print("Last 10 rows:")
print(kp_df.tail(10).to_string(index=False))

print()
print("Kp range:")
print(
    "Min:",
    kp_df["kp"].min(),
    "Max:",
    kp_df["kp"].max()
)

print()
print("ap range:")
print(
    "Min:",
    kp_df["ap"].min(),
    "Max:",
    kp_df["ap"].max()
)

print()
print("Missing values:")
print(kp_df.isna().sum())

print()
print("Saved to:")
print(CSV_FILE)