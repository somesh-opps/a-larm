"""
seed_data.py
============
Populates the MongoDB *spaceweather.telemetry* collection with 10 synthetic
SpaceWeatherEvent documents matching the new canonical schema.

Run from the backend/ directory:
    source .venv/bin/activate
    python3 seed_data.py
"""

import os
import random
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.server_api import ServerApi

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
load_dotenv()

MONGO_URI = os.getenv("MONGODB_CONNECTION_STRING") or os.getenv("MONGODB_URI")
DB_NAME   = os.getenv("MONGODB_DB_NAME", "spaceweather")
COLL_NAME = "telemetry"

if not MONGO_URI:
    raise SystemExit(
        "ERROR: Neither MONGODB_CONNECTION_STRING nor MONGODB_URI is set in .env"
    )

# Seed the RNG so the run is reproducible
random.seed(42)

def make_event(idx: int, ts: datetime) -> dict:
    event_id = f"SW-2026-07-04-{idx:03d}"
    
    if 7 <= idx <= 9:
        severity = "HIGH"
        sdi_score = random.uniform(75, 95)
        kp = random.uniform(7.0, 8.0)
        speed = random.uniform(550, 650)
        bz = random.uniform(-15.0, -10.0)
        drivers = ["CME Impact", "High Speed Solar Wind Stream"]
    else:
        severity = "LOW" if idx < 5 else "MODERATE"
        sdi_score = random.uniform(20, 60)
        kp = random.uniform(2.0, 5.0)
        speed = random.uniform(350, 500)
        bz = random.uniform(-5.0, 2.0)
        drivers = ["Coronal Hole High Speed Stream"]

    return {
        "event_id": event_id,
        "timestamp": ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "received_at": datetime.now(timezone.utc).isoformat(),
        "ingested_at": datetime.now(timezone.utc),
        "sdi_score": round(sdi_score, 2),
        "confidence": round(random.uniform(0.85, 0.98), 2),
        "severity": severity,
        "event_type": "GEOMAGNETIC_STORM" if kp >= 5 else "SOLAR_WIND_ENHANCEMENT",
        "components": {
            "solar_wind": {
                "density": {"value": round(random.uniform(5.0, 15.0), 1), "z_score": round(random.uniform(0.5, 2.0), 2)},
                "speed": {"value": round(speed, 1), "z_score": round((speed - 400) / 50, 2)},
                "thermal_speed": {"value": round(random.uniform(30.0, 50.0), 1), "z_score": 1.0}
            },
            "magnetic_field_bz": {
                "value": round(bz, 1),
                "z_score": round(abs(bz) / 3.0, 2)
            },
            "proton_flux": {
                "value": round(random.uniform(10.0, 100.0), 1),
                "z_score": round(random.uniform(0.1, 1.5), 2)
            },
            "alpha_proton_ratio": {
                "value": round(random.uniform(0.02, 0.08), 3),
                "z_score": round(random.uniform(0.5, 2.0), 2)
            },
            "geomagnetic": {
                "kp": round(kp, 1),
                "ap": round(kp * 12),
                "kp_z_score": round((kp - 2) / 1.5, 2),
                "activity_level": "STRONG_STORM" if kp >= 7 else ("MINOR_STORM" if kp >= 5 else "NORMAL")
            },
            "ml_anomaly": None
        },
        "event_summary": {
            "duration_minutes": round(random.uniform(60, 240), 1),
            "peak_solar_wind_speed": round(speed, 1)
        },
        "drivers": drivers,
        "data_sources": ["Aditya-L1", "DSCOVR"]
    }

# ---------------------------------------------------------------------------
# Build documents
# ---------------------------------------------------------------------------
docs = []
START = datetime(2026, 7, 4, 12, 0, 0, tzinfo=timezone.utc)
STEP  = timedelta(minutes=15)

for i in range(1, 11):
    docs.append(make_event(i, START + STEP * (i - 1)))

# ---------------------------------------------------------------------------
# Insert into MongoDB
# ---------------------------------------------------------------------------
print(f"Connecting to MongoDB Atlas … (db={DB_NAME}, coll={COLL_NAME})")
client = MongoClient(MONGO_URI, server_api=ServerApi("1"), serverSelectionTimeoutMS=6000)
client.admin.command("ping")
print("Connected.")

coll = client[DB_NAME][COLL_NAME]

# Optional: Clear existing telemetry to avoid duplicate event_ids / clutter
# coll.delete_many({})

result = coll.insert_many(docs)
print(f"Inserted {len(result.inserted_ids)} documents.")
client.close()

# ---------------------------------------------------------------------------
# Quick summary
# ---------------------------------------------------------------------------
print()
print(f"{'Event ID':<20} {'Time':<22} {'Severity':<10} {'SDI':<8} {'Kp':<6} {'Speed':<8}")
print("-" * 76)
for d in docs:
    print(f"{d['event_id']:<20} {d['timestamp']:<22} {d['severity']:<10} {d['sdi_score']:<8.1f} "
          f"{d['components']['geomagnetic']['kp']:<6.1f} {d['components']['solar_wind']['speed']['value']:<8.1f}")
print()
