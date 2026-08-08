import json
import time
import requests
from datetime import datetime

INGEST_URL = "http://localhost:8000/api/telemetry/ingest"
DEMO_FILE = "solar_events.json"
INTERVAL_SECONDS = 5

def run_demo():
    # Load the events
    with open(DEMO_FILE, "r") as f:
        data = json.load(f)

    events = data["events"]

    # Sort by sdi_score ascending so demo builds from quiet → storm
    # This gives the best narrative arc for judges
    events_sorted = sorted(events, key=lambda x: x["sdi_score"])

    print(f"Loaded {len(events_sorted)} events from Aditya-L1 data")
    print(f"Posting one event every {INTERVAL_SECONDS} seconds")
    print(f"Demo will run for ~{len(events_sorted) * INTERVAL_SECONDS / 60:.1f} minutes")
    print("="*60)

    for i, event in enumerate(events_sorted):
        print(f"\n[{i+1}/{len(events_sorted)}] Posting: {event['event_id']}")
        print(f"  SDI Score : {event['sdi_score']}")
        print(f"  Severity  : {event['severity']}")
        print(f"  Kp        : {event['components']['geomagnetic']['kp']}")
        print(f"  Activity  : {event['components']['geomagnetic']['activity_level']}")
        print(f"  Drivers   : {', '.join(event['drivers'])}")

        try:
            response = requests.post(INGEST_URL, json=event, timeout=10)
            if response.status_code == 201:
                print(f"  ✅ Ingested successfully")
            else:
                print(f"  ❌ Failed: {response.status_code} — {response.text[:100]}")
        except Exception as e:
            print(f"  ❌ Error: {e}")

        if i < len(events_sorted) - 1:
            print(f"  ⏳ Waiting {INTERVAL_SECONDS}s for next event...")
            time.sleep(INTERVAL_SECONDS)

    print("\n" + "="*60)
    print("Demo replay complete.")

if __name__ == "__main__":
    run_demo()