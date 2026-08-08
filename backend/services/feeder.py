"""
services/feeder.py
==================
Continuous background loop that ingests events from solar_events.json
into the telemetry collection one at a time.

Key design decision:
  Each document's `timestamp` field is set to datetime.utcnow() so that
  GET /status (which sorts by timestamp DESC) always returns the most
  recently inserted feeder document — even though the source JSON events
  have historical timestamps.

  The original JSON timestamp is preserved as `original_timestamp`.

When the last event is reached the loop wraps back to index 0 and
continues indefinitely — the dashboard always has fresh, changing data.
"""

import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path

logger = logging.getLogger("spaceweather.feeder")

# How long to wait between successive event ingestions (seconds)
INTERVAL_SECONDS: float = float(os.getenv("FEEDER_INTERVAL", "5"))

_BACKEND_DIR = Path(__file__).resolve().parent.parent
EVENTS_FILE = _BACKEND_DIR / "solar_events.json"


def _load_events() -> list:
    with open(EVENTS_FILE, "r") as f:
        data = json.load(f)
    events = data.get("events", [])
    if not events:
        raise ValueError(f"No events found in {EVENTS_FILE}")
    logger.info(f"Feeder loaded {len(events)} events from {EVENTS_FILE.name}")
    return events


async def run() -> None:
    """
    Infinite async loop — ingests one event per INTERVAL_SECONDS,
    wrapping back to index 0 after the last event.
    """
    from db import get_telemetry_collection
    from services.alert_engine import classify_alert, get_alert_color, get_alert_status, get_telemetry_status, get_data_source_status
    from services.risk_engine import map_infrastructure_risk, get_current_event_status
    from services.explainer import explain_alert
    from services.intelligence import generate_intelligence_briefing

    events = _load_events()
    total = len(events)
    index = 0
    cycle = 1

    logger.info(
        f"Feeder started — 1 event every {INTERVAL_SECONDS}s "
        f"({total} events, looping forever)"
    )

    while True:
        event = events[index]
        event_id = event.get("event_id", f"unknown-{index}")

        try:
            collection = get_telemetry_collection()
            now = datetime.now(timezone.utc)

            doc = dict(event)

            # ── CRITICAL FIX ──────────────────────────────────────────────────
            # Overwrite timestamp with NOW so /status (sorted by timestamp DESC)
            # always surfaces this freshly-inserted document.
            # The original JSON timestamp is kept as `original_timestamp`.
            doc["original_timestamp"] = doc.get("timestamp")
            doc["timestamp"] = now.isoformat()
            # ─────────────────────────────────────────────────────────────────

            doc["received_at"] = now.isoformat()
            doc["ingested_at"] = now
            doc["_feeder_cycle"] = cycle
            doc["_feeder_index"] = index

            sdi_score = float(doc.get("sdi_score", 0.0))

            alert_level = classify_alert(sdi_score)
            alert_color = get_alert_color(alert_level)
            infrastructure_risks = await map_infrastructure_risk(doc)
            why = await explain_alert(doc)

            enriched = {
                **doc,
                "alert_level": alert_level,
                "alert_color": alert_color,
                "infrastructure_risks": infrastructure_risks,
                "why": why,
            }

            intelligence = await generate_intelligence_briefing(enriched)

            doc["alert_level"] = alert_level
            doc["alert_color"] = alert_color
            doc["infrastructure_risks"] = infrastructure_risks
            doc["why"] = why
            doc["intelligence"] = intelligence
            doc["system_status"] = {
                "current_event": get_current_event_status(doc),
                "alert_level": get_alert_status(doc),
                "swis_telemetry": get_telemetry_status(doc),
                "data_sources": get_data_source_status(doc),
            }

            await collection.insert_one(doc)

            logger.info(
                f"[cycle={cycle} {index+1}/{total}] ingested {event_id} "
                f"SDI={sdi_score:.1f} level={alert_level}"
            )

        except asyncio.CancelledError:
            logger.info("Feeder cancelled — shutting down.")
            raise

        except Exception as exc:
            logger.warning(
                f"[cycle={cycle} {index+1}/{total}] {event_id}: {exc}"
            )

        # advance — wrap around at end
        index += 1
        if index >= total:
            index = 0
            cycle += 1
            logger.info(
                f"Feeder wrapped — starting cycle {cycle} "
                f"({total} events completed)"
            )

        try:
            await asyncio.sleep(INTERVAL_SECONDS)
        except asyncio.CancelledError:
            logger.info("Feeder cancelled during sleep — shutting down.")
            raise
