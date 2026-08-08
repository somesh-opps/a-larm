import json
from fastapi.testclient import TestClient

try:
    from backend.main import app
except ImportError:
    from main import app

def test_api_routes():
    with TestClient(app) as client:
        print("\n--- 1. Testing Root & Health Check ---")
        res_root = client.get("/")
        assert res_root.status_code == 200
        print("GET / ->", res_root.json())

        res_health = client.get("/health")
        assert res_health.status_code == 200
        print("GET /health ->", res_health.json())

        print("\n--- 2. Testing Risk Infrastructure Zones & Evaluation ---")
        res_risk_zones = client.get("/api/risk/infra")
        assert res_risk_zones.status_code == 200
        zones = res_risk_zones.json()
        print(f"GET /api/risk/infra -> Loaded {len(zones)} risk zones.")
        for z in zones:
            print(f"  - [{z['zone_id']}] {z['zone_name']} (Base Risk: {z['baseline_risk_score']})")

        risk_eval_payload = {
            "zone_id": "ZONE-WG-MH-01",
            "infra_id": "INFRA-KONKAN-BR-12",
            "current_sdi": 82.5,
            "rainfall_24h_mm": 140.0,
            "vibration_hz": 18.5,
            "ground_tilt_deg": 3.8
        }
        res_eval = client.post("/api/risk/evaluate", json=risk_eval_payload)
        assert res_eval.status_code == 200
        print("POST /api/risk/evaluate ->", json.dumps(res_eval.json(), indent=2))

        print("\n--- 3. Testing Raw Telemetry Ingestion (Should Auto-Trigger Alert) ---")
        telemetry_payload = {
            "sensor_id": "SENS-MH-042",
            "infra_id": "INFRA-KONKAN-BR-12",
            "infra_type": "BRIDGE",
            "location": {
                "latitude": 18.9220,
                "longitude": 72.8347,
                "state": "Maharashtra",
                "district": "Raigad"
            },
            "vibration_hz": 26.5,  # Exceeds 25Hz critical threshold
            "tilt_degrees": 4.8,   # Exceeds 4.5deg critical threshold
            "strain_microstrain": 1350.0,
            "soil_moisture_pct": 88.5,
            "rainfall_mm_24h": 165.0,
            "temperature_c": 27.5
        }
        res_telem = client.post("/api/telemetry/raw", json=telemetry_payload)
        if res_telem.status_code != 201:
            print("POST /api/telemetry/raw ERROR:", res_telem.status_code, res_telem.text)
        assert res_telem.status_code == 201
        print("POST /api/telemetry/raw ->", res_telem.json())
        triggered_alert_code = res_telem.json().get("triggered_alert_code")

        print("\n--- 4. Testing Alerts API ---")
        res_alerts = client.get("/api/alerts")
        assert res_alerts.status_code == 200
        alerts_list = res_alerts.json()
        print(f"GET /api/alerts -> Found {len(alerts_list)} alerts.")

        if triggered_alert_code:
            print(f"\n--- 5. Testing Alert Status Update for {triggered_alert_code} ---")
            status_payload = {
                "status": "ACKNOWLEDGED",
                "updated_by": "Senior_District_Engineer",
                "comment": "Field team dispatched to inspect structural bearings on Konkan Bridge 12."
            }
            res_status = client.patch(f"/api/alerts/{triggered_alert_code}/status", json=status_payload)
            assert res_status.status_code == 200
            print(f"PATCH /api/alerts/{triggered_alert_code}/status ->", json.dumps(res_status.json(), indent=2))

            print(f"\n--- 6. Testing Groq AI Alert Explainer for {triggered_alert_code} ---")
            res_explain = client.post(f"/api/alerts/{triggered_alert_code}/explain")
            assert res_explain.status_code == 200
            print(f"POST /api/alerts/{triggered_alert_code}/explain ->", json.dumps(res_explain.json(), indent=2))

if __name__ == "__main__":
    test_api_routes()
    print("\nALL VERIFICATION TESTS PASSED SUCCESSFULLY! ✅")
