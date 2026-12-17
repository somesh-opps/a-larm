from pathlib import Path
import pandas as pd
import json
import numpy as np


# ============================================================
# API JSON EXPORT
# Fixed backend contract for Somesh
# ============================================================

print("=" * 80)
print("SOLAR DISTURBANCE API JSON EXPORT")
print("=" * 80)


# ------------------------------------------------------------
# PATHS
# ------------------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[2]

INPUT_FILE = (
    PROJECT_ROOT
    / "output"
    / "sdi"
    / "solar_disturbance_index.csv"
)

OUTPUT_DIR = (
    PROJECT_ROOT
    / "output"
    / "api"
)

OUTPUT_DIR.mkdir(
    parents=True,
    exist_ok=True
)

OUTPUT_FILE = (
    OUTPUT_DIR
    / "solar_events.json"
)


# ------------------------------------------------------------
# LOAD DATA
# ------------------------------------------------------------

print("\nInput:")
print(INPUT_FILE)

if not INPUT_FILE.exists():

    print("\nERROR: Input file does not exist.")

    raise SystemExit


df = pd.read_csv(INPUT_FILE)

print("\nEpisodes loaded:", len(df))


# ------------------------------------------------------------
# HELPER FUNCTIONS
# ------------------------------------------------------------

def safe_float(value):

    if pd.isna(value):
        return None

    return round(float(value), 6)


def safe_int(value):

    if pd.isna(value):
        return None

    return int(value)


def iso_timestamp(value):

    if pd.isna(value):
        return None

    timestamp = pd.to_datetime(value)

    # Keep milliseconds.
    return timestamp.strftime(
        "%Y-%m-%dT%H:%M:%S.%f"
    )[:-3] + "Z"


# ------------------------------------------------------------
# SEVERITY MAPPING
# ------------------------------------------------------------

def get_severity(sdi_class):

    mapping = {

        "QUIET": "LOW",

        "MILD": "LOW",

        "MODERATE": "MEDIUM",

        "SEVERE": "HIGH",

        "EXTREME": "CRITICAL",

    }

    return mapping.get(
        str(sdi_class).upper(),
        "UNKNOWN"
    )


# ------------------------------------------------------------
# GEOMAGNETIC ACTIVITY
# ------------------------------------------------------------

def get_activity_level(row):

    # The anomaly+Kp dataset contains the original
    # geomagnetic classification.

    if "geomagnetic_class" in row.index:

        value = row["geomagnetic_class"]

        if pd.notna(value):

            return str(value)

    # Fallback classification from Kp.

    kp = row.get("kp_max")

    if pd.isna(kp):

        return None

    kp = float(kp)

    if kp >= 7:
        return "STRONG_STORM"

    elif kp >= 5:
        return "STORM"

    elif kp >= 4:
        return "ACTIVE"

    else:
        return "QUIET"


# ------------------------------------------------------------
# DRIVER GENERATION
# ------------------------------------------------------------

def generate_drivers(row):

    drivers = []

    # SWIS anomaly

    swis = row.get(
        "swis_component",
        np.nan
    )

    if pd.notna(swis) and float(swis) >= 0.50:

        drivers.append(
            "Strong solar-wind plasma anomaly"
        )

    # Alpha/proton

    composition = row.get(
        "composition_component",
        np.nan
    )

    if (
        pd.notna(composition)
        and float(composition) >= 0.50
    ):

        drivers.append(
            "Significant alpha/proton composition change"
        )

    # Magnetic field

    magnetic = row.get(
        "magnetic_component",
        np.nan
    )

    if (
        pd.notna(magnetic)
        and float(magnetic) >= 0.50
    ):

        drivers.append(
            "Strong southward magnetic-field disturbance"
        )

    # Geomagnetic

    geomagnetic = row.get(
        "geomagnetic_component",
        np.nan
    )

    if (
        pd.notna(geomagnetic)
        and float(geomagnetic) >= 0.50
    ):

        drivers.append(
            "Strong geomagnetic activity"
        )

    # ML anomaly

    anomaly_points = row.get(
        "anomaly_points",
        np.nan
    )

    if (
        pd.notna(anomaly_points)
        and float(anomaly_points) > 0
    ):

        drivers.append(
            "ML detected anomalous behaviour"
        )

    # Always provide something.

    if not drivers:

        drivers.append(
            "Multi-parameter solar-wind disturbance"
        )

    return drivers


# ------------------------------------------------------------
# DATA SOURCES
# ------------------------------------------------------------

def get_data_sources(row):

    sources = []

    # SWIS information is represented by the anomaly pipeline.

    if (
        pd.notna(row.get("peak_anomaly_score", np.nan))
        or pd.notna(row.get("swis_component", np.nan))
    ):

        sources.append(
            "Aditya-L1 SWIS"
        )

    # Alpha/proton is also SWIS-derived.

    # MAG

    if (
        pd.notna(row.get("bz_gsm_min", np.nan))
        or pd.notna(row.get("bz_gsm_median", np.nan))
    ):

        sources.append(
            "Aditya-L1 MAG"
        )

    # Kp/ap

    if (
        pd.notna(row.get("kp_max", np.nan))
        or pd.notna(row.get("ap_max", np.nan))
    ):

        sources.append(
            "GFZ Kp/ap"
        )

    return sources


# ============================================================
# BUILD EVENTS
# ============================================================

events = []

# Keep a per-date counter so event IDs remain deterministic.

date_counters = {}


for _, row in df.iterrows():

    start_time = row.get("start_time")

    if pd.isna(start_time):

        continue

    timestamp = pd.to_datetime(start_time)

    date_key = timestamp.strftime(
        "%Y-%m-%d"
    )

    date_counters[date_key] = (
        date_counters.get(date_key, 0) + 1
    )

    event_number = date_counters[date_key]

    event_id = (
        f"SW-{timestamp.strftime('%Y-%m-%d')}"
        f"-{event_number:03d}"
    )

    # --------------------------------------------------------
    # Confidence
    # --------------------------------------------------------

    # IMPORTANT:
    # confidence represents measurement coverage in this
    # implementation, not a statistically calibrated ML
    # probability.

    confidence = safe_float(
        row.get("data_coverage", np.nan)
    )

    # --------------------------------------------------------
    # Alpha/proton
    # --------------------------------------------------------

    alpha_value = safe_float(
        row.get(
            "alpha_proton_ratio_median",
            np.nan
        )
    )

    alpha_z = safe_float(
        row.get(
            "alpha_proton_ratio_z_score",
            np.nan
        )
    )

    # --------------------------------------------------------
    # Bz GSM
    # --------------------------------------------------------

    # Use the minimum Bz because the southward excursion is
    # the physically important magnetic disturbance signal.

    bz_value = safe_float(
        row.get(
            "bz_gsm_min",
            np.nan
        )
    )

    bz_z = safe_float(
        row.get(
            "bz_gsm_z_score_min",
            np.nan
        )
    )

    # --------------------------------------------------------
    # SDI
    # --------------------------------------------------------

    sdi_score = safe_float(
        row.get(
            "sdi",
            np.nan
        )
    )

    sdi_class = row.get(
        "sdi_class"
    )

    # --------------------------------------------------------
    # Event object
    # --------------------------------------------------------

    event = {

        "event_id": event_id,

        "timestamp": iso_timestamp(
            start_time
        ),

        "start_time": iso_timestamp(
            row.get("start_time")
        ),

        "end_time": iso_timestamp(
            row.get("end_time")
        ),

        "sdi_score": sdi_score,

        "confidence": confidence,

        "severity": get_severity(
            sdi_class
        ),

        "event_type":
            "SPACE_WEATHER_DISTURBANCE",

        "components": {

            "solar_wind": {

                "density": {
                    "value": None,
                    "z_score": None
                },

                "speed": {
                    "value": None,
                    "z_score": None
                },

                "thermal_speed": {
                    "value": None,
                    "z_score": None
                }
            },

            "alpha_proton_ratio": {

                "value": alpha_value,

                "z_score": alpha_z
            },

            "proton_flux": {

                "value": None,

                "z_score": None
            },

            "magnetic_field_bz": {

                "value": bz_value,

                "z_score": bz_z
            },

            "geomagnetic": {

                "kp": safe_float(
                    row.get(
                        "kp_max",
                        np.nan
                    )
                ),

                "ap": safe_float(
                    row.get(
                        "ap_max",
                        np.nan
                    )
                ),

                "kp_z_score": None,

                "activity_level":
                    get_activity_level(row)
            },

            "ml_anomaly": {

                "anomaly_score":
                    safe_float(
                        row.get(
                            "peak_anomaly_score",
                            np.nan
                        )
                    ),

                "anomaly_points":
                    safe_int(
                        row.get(
                            "anomaly_points",
                            np.nan
                        )
                    )
            }
        },

        "event_summary": {

            "duration_minutes":
                safe_float(
                    row.get(
                        "duration_minutes",
                        np.nan
                    )
                ),

            "peak_solar_wind_speed":
                None,

            "peak_density":
                None,

            "peak_thermal_speed":
                None,

            "peak_kp":
                safe_float(
                    row.get(
                        "kp_max",
                        np.nan
                    )
                ),

            "peak_ap":
                safe_float(
                    row.get(
                        "ap_max",
                        np.nan
                    )
                )
        },

        "drivers":
            generate_drivers(row),

        "data_sources":
            get_data_sources(row)
    }

    events.append(event)


# ============================================================
# FINAL API OBJECT
# ============================================================

api_data = {

    "schema_version": "1.0",

    "generated_at": pd.Timestamp.utcnow().strftime(
        "%Y-%m-%dT%H:%M:%S.%f"
    )[:-3] + "Z",

    "total_events": len(events),

    "events": events
}


# ============================================================
# SAVE JSON
# ============================================================

with open(
    OUTPUT_FILE,
    "w",
    encoding="utf-8"
) as file:

    json.dump(
        api_data,
        file,
        indent=2,
        ensure_ascii=False
    )


# ============================================================
# REPORT
# ============================================================

print("\n" + "=" * 80)
print("API JSON EXPORT COMPLETE")
print("=" * 80)

print("\nEvents exported:", len(events))

print("\nExample event:")

if events:

    print(
        json.dumps(
            events[0],
            indent=2,
            ensure_ascii=False
        )
    )

print("\nSaved to:")
print(OUTPUT_FILE)

print("\n" + "=" * 80)
print("BACKEND JSON READY")
print("=" * 80)