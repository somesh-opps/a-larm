import asyncio
import httpx
from pprint import pprint

async def test_ingest():
    payload = {
        "event_id": "EVT-12345",
        "timestamp": "2026-08-08T12:00:00Z",
        "sdi_score": 75.5,
        "confidence": 0.95,
        "components": {
            "solar_wind": {
                "density": {"value": 15.0, "z_score": 2.5},
                "speed": {"value": 600.0, "z_score": 1.8},
                "thermal_speed": {"value": 45.0, "z_score": 1.2}
            },
            "magnetic_field_bz": {"value": -12.5, "z_score": 3.0},
            "proton_flux": {"value": 100.0, "z_score": 1.5},
            "alpha_proton_ratio": {"value": 0.05, "z_score": 0.5}
        }
    }
    
    # We will test using httpx to the local FastAPI app
    from main import app
    from httpx import ASGITransport
    from db import init_db
    
    # Need to initialize DB for Motor to work!
    await init_db()
    
    async with httpx.AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post("/api/telemetry/ingest", json=payload)
        print(f"Status Code: {response.status_code}")
        if response.status_code != 201:
            print(f"Error: {response.text}")
        else:
            print("Response:")
            pprint(response.json())

if __name__ == "__main__":
    asyncio.run(test_ingest())
