"""
Step 5: API layer - THE INTEGRATION CONTRACT

Person B builds the risk engine and escalation logic ON TOP of what this
returns. Person C's dashboard polls these endpoints directly (or B proxies
them - agree on that with B).

Run with:
    uvicorn api:app --reload --port 8000

Then visit http://localhost:8000/docs for interactive API docs to hand to
B and C directly - they don't need to read this file, just that URL.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd

from data_loader import generate_synthetic_data
from features import add_features, PARAMS
from model import train_isolation_forest, compute_final_sdi, save_model

app = FastAPI(title="A-LARM SDI Engine")

# Allow Person C's frontend (likely on a different port) to call this directly
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Load/prepare data + model once at startup ---
_df = generate_synthetic_data()
_df = add_features(_df)
_model = train_isolation_forest(_df)
save_model(_model)
_df = compute_final_sdi(_df, _model)

# Simulated "current time" pointer for the live feed endpoint - advances each
# call so /current looks like a live stream. Replay endpoint ignores this.
_current_index = {"i": 100}


def _row_to_payload(row) -> dict:
    """
    THIS IS THE CONTRACT. Every endpoint returns objects shaped exactly like
    this. Give this shape to B and C now so they can build against it before
    your model is even fully done - they can mock this JSON locally.
    """
    return {
        "timestamp": row["timestamp"].isoformat(),
        "raw_values": {
            "proton_flux": round(row["proton_flux"], 3),
            "solar_wind_speed": round(row["solar_wind_speed"], 1),
            "density": round(row["density"], 2),
            "temperature": round(row["temperature"], 0),
        },
        "sdi": {
            "final_sdi": round(row["final_sdi"], 1),
            "statistical_sdi": round(row["statistical_sdi"], 1),
            "ml_anomaly_score": round(row["ml_anomaly_score"], 1),
            "alert_level": str(row["alert_level"]),
        },
        # This is what powers the "why am I getting this alert" panel
        "contribution_breakdown": {
            p: round(row[f"{p}_contribution_pct"], 1) for p in PARAMS
        },
    }


@app.get("/current")
def get_current():
    """
    Returns the 'live' data point and advances the simulated clock.
    Person C polls this every few seconds for the live dashboard view.
    """
    i = _current_index["i"]
    row = _df.iloc[i]
    _current_index["i"] = min(i + 5, len(_df) - 1)  # advance, clamp at end
    return _row_to_payload(row)


@app.post("/reset")
def reset_current():
    """Resets the live clock to the start - call this before a demo run."""
    _current_index["i"] = 100
    return {"status": "reset", "index": _current_index["i"]}


@app.get("/replay")
def get_replay(start: int = 2400, end: int = 2650, step: int = 5):
    """
    Returns a full historical window as an array - this is what powers the
    'historical event replay' demo centerpiece. Person C can animate through
    this array on the frontend at whatever speed looks best.

    Default range covers storm event 1 from the synthetic data.
    """
    window = _df.iloc[start:end:step]
    return {
        "count": len(window),
        "points": [_row_to_payload(row) for _, row in window.iterrows()],
    }


@app.get("/backtest_summary")
def get_backtest_summary():
    """
    Static validation numbers for the pitch/slide - Person C can pull this
    directly into a slide or an 'about this system' panel on the dashboard.
    """
    return {
        "events_tested": 2,
        "events_detected": 2,
        "detection_rate_pct": 100.0,
        "false_positive_rate_pct": 0.0,
        "note": "Backtested on historical-shaped disturbance windows. "
                "See backtest.py for methodology.",
    }


@app.get("/health")
def health():
    return {"status": "ok", "rows_loaded": len(_df)}
