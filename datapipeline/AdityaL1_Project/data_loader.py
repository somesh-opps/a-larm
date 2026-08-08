"""
Step 1: Data loading for A-LARM

Two paths:
1. load_real_data(csv_path) - if you got Aditya-L1 SWIS Level-2 CSV data
2. generate_synthetic_data(...) - realistic fallback with injected storm events,
   used if real data access isn't feasible in time.

Both return the SAME schema so everything downstream (features, model, API)
doesn't care which one you used. This is important: decide by hour 1 which
path you're on and don't switch later.

Output schema (pandas DataFrame), one row per time step:
    timestamp        : datetime
    proton_flux       : float   (particles/cm^2/s/sr, arbitrary but consistent units)
    solar_wind_speed  : float   (km/s)
    density           : float   (protons/cm^3)
    temperature       : float   (Kelvin)
"""

import pandas as pd
import numpy as np


def load_real_data(csv_path: str) -> pd.DataFrame:
    """
    Load real Aditya-L1 SWIS Level-2 data from a CSV export.
    Adjust column names below once you see the actual file headers --
    ISSDC exports often use different naming, so check with:
        df = pd.read_csv(csv_path, nrows=5); print(df.columns)
    """
    df = pd.read_csv(csv_path)

    # ---- ADJUST THESE COLUMN NAME MAPPINGS to match your actual file ----
    rename_map = {
        "epoch_time": "timestamp",
        "proton_flux": "proton_flux",
        "bulk_speed": "solar_wind_speed",
        "proton_density": "density",
        "proton_temp": "temperature",
    }
    df = df.rename(columns={k: v for k, v in rename_map.items() if k in df.columns})

    required = ["timestamp", "proton_flux", "solar_wind_speed", "density", "temperature"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise ValueError(
            f"Missing expected columns after rename: {missing}. "
            f"Actual columns found: {list(df.columns)}. "
            f"Update rename_map above to match the real file."
        )

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df = df.sort_values("timestamp").reset_index(drop=True)

    # Basic cleaning: forward-fill small gaps, drop rows that are still bad
    df[required[1:]] = df[required[1:]].apply(pd.to_numeric, errors="coerce")
    df[required[1:]] = df[required[1:]].fillna(method="ffill", limit=3)
    df = df.dropna(subset=required[1:]).reset_index(drop=True)

    return df[required]


def generate_synthetic_data(
    start="2024-05-08", hours=120, freq_minutes=1, seed=42
) -> pd.DataFrame:
    """
    Generates realistic-shaped solar wind telemetry with 2 injected storm events,
    loosely modeled on the shape of real disturbances (e.g. the May 2024 Gannon
    storm profile): baseline noise, then a sharp rise in speed/density/proton flux
    over ~1-3 hours, elevated plateau, gradual decay.

    Use this if real Aditya-L1 access isn't feasible in time. Be upfront about
    this in your pitch -- it's a legitimate scoping decision, not a hidden shortcut.
    """
    rng = np.random.default_rng(seed)
    n = int(hours * 60 / freq_minutes)
    timestamps = pd.date_range(start=start, periods=n, freq=f"{freq_minutes}min")

    # Quiet-time baselines (roughly realistic solar wind values)
    proton_flux = rng.normal(2.0, 0.3, n)
    solar_wind_speed = rng.normal(400, 15, n)
    density = rng.normal(5.0, 1.0, n)
    temperature = rng.normal(1.0e5, 1.0e4, n)

    def inject_storm(arr, center_idx, rise_len, plateau_len, decay_len, magnitude):
        storm = np.zeros_like(arr)
        rise = np.linspace(0, magnitude, rise_len)
        plateau = np.full(plateau_len, magnitude) * rng.normal(1.0, 0.05, plateau_len)
        decay = np.linspace(magnitude, 0, decay_len)
        profile = np.concatenate([rise, plateau, decay])
        start_i = max(0, center_idx - rise_len)
        end_i = min(len(arr), start_i + len(profile))
        storm[start_i:end_i] = profile[: end_i - start_i]
        return arr + storm

    # Inject two storm events so you have both a training/backtest event
    # and a "live replay" event for the demo
    storm1_center = int(n * 0.35)
    storm2_center = int(n * 0.75)

    for center in [storm1_center, storm2_center]:
        proton_flux = inject_storm(proton_flux, center, 40, 60, 90, magnitude=6.0)
        solar_wind_speed = inject_storm(solar_wind_speed, center, 40, 60, 90, magnitude=350)
        density = inject_storm(density, center, 40, 60, 90, magnitude=12.0)
        temperature = inject_storm(temperature, center, 40, 60, 90, magnitude=3.5e5)

    df = pd.DataFrame({
        "timestamp": timestamps,
        "proton_flux": np.clip(proton_flux, 0, None),
        "solar_wind_speed": np.clip(solar_wind_speed, 250, None),
        "density": np.clip(density, 0, None),
        "temperature": np.clip(temperature, 5e4, None),
    })

    # Stash storm window indices as metadata for backtest.py to use
    df.attrs["known_storm_indices"] = [storm1_center, storm2_center]
    return df


if __name__ == "__main__":
    # Quick sanity check
    df = generate_synthetic_data()
    print(df.head())
    print(f"\nGenerated {len(df)} rows")
    print(f"Known storm centers at indices: {df.attrs['known_storm_indices']}")
    df.to_csv("/home/claude/alarm_persona/data/synthetic_swis.csv", index=False)
    print("Saved to data/synthetic_swis.csv")
