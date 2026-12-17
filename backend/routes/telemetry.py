import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from datetime import datetime, timezone

try:
    from backend.models import (
        RawTelemetryInput, SDIReportInput, TelemetryRecord,
        SpaceWeatherEvent, SpaceWeatherEventRecord,
    )
    from backend.db import get_telemetry_collection, get_alerts_collection
    from backend.services.alert_engine import AlertEngine, classify_alert, get_alert_color, get_alert_status, get_telemetry_status, get_data_source_status
    from backend.services.risk_engine import map_infrastructure_risk, get_current_event_status
    from backend.services.explainer import explain_alert
    from backend.services.intelligence import generate_intelligence_briefing
except ImportError:
    from models import (
        RawTelemetryInput, SDIReportInput, TelemetryRecord,
        SpaceWeatherEvent, SpaceWeatherEventRecord,
    )
    from db import get_telemetry_collection, get_alerts_collection
    from services.alert_engine import AlertEngine, classify_alert, get_alert_color, get_alert_status, get_telemetry_status, get_data_source_status
    from services.risk_engine import map_infrastructure_risk, get_current_event_status
    from services.explainer import explain_alert
    from services.intelligence import generate_intelligence_briefing

router = APIRouter(prefix="/api/telemetry", tags=["Telemetry & SDI"])


# ---------------------------------------------------------------------------
# POST /ingest — SDI telemetry ingestion
# ---------------------------------------------------------------------------
@router.post(
    "/ingest",
    response_model=SpaceWeatherEventRecord,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest SDI telemetry reading",
    description=(
        "Accepts a structured SDI telemetry payload, persists it to the "
        "*telemetry* collection, and returns the stored document with its "
        "generated MongoDB `_id` serialised as a string."
    ),
)
async def ingest_sdi_telemetry(data: SpaceWeatherEvent):
    """
    Ingest one SDI telemetry record.

    Body fields
    -----------
    - **timestamp** – ISO-8601 UTC string
    - **sdi_score** – float 0-100
    - **confidence** – float 0-1
    - **components** – dict with proton_flux, alpha_proton_ratio, magnetic_field_bz
      (each containing `value` and `z_score`)
    """
    try:
        collection = get_telemetry_collection()

        doc = data.model_dump()
        doc["received_at"] = datetime.utcnow().isoformat()
        doc["ingested_at"] = datetime.now(timezone.utc)

        result = await collection.insert_one(doc)

        # Re-fetch to get the exact persisted state (avoids any driver mutation)
        stored = await collection.find_one({"_id": result.inserted_id})
        if stored is None:
            raise RuntimeError("Document disappeared immediately after insert.")

        # ── Pre-generate intelligence briefing and persist it back ────────────
        # Enrich the stored doc the same way /status and /intelligence do, then
        # call Groq immediately.  The result is written back under 'intelligence'
        # so the demo poll loop (/intelligence/latest) reads from DB — zero live
        # Groq calls during the dashboard refresh cycle.
        sdi_score  = float(stored.get("sdi_score", 0.0))
        components = stored.get("components", {})
        enriched_for_briefing = {
            **stored,
            "_id":                 str(stored["_id"]),
            "alert_level":         classify_alert(sdi_score),
            "alert_color":         get_alert_color(classify_alert(sdi_score)),
            "infrastructure_risks": await map_infrastructure_risk(stored),
            "why":                 await explain_alert(stored),
            "system_status": {
                "current_event": get_current_event_status(stored),
                "alert_level": get_alert_status(stored),
                "swis_telemetry": get_telemetry_status(stored),
                "data_sources": get_data_source_status(stored),
            }
        }
        intelligence = await generate_intelligence_briefing(enriched_for_briefing)
        await collection.update_one(
            {"_id": result.inserted_id},
            {"$set": {"intelligence": intelligence}},
        )
        # ─────────────────────────────────────────────────────────────────────

        stored["_id"] = str(stored["_id"])
        stored["intelligence"] = intelligence
        return SpaceWeatherEventRecord(**stored)

    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to ingest SDI telemetry: {exc}",
        )


@router.post("/raw", status_code=status.HTTP_201_CREATED)
async def ingest_raw_telemetry(data: RawTelemetryInput):
    """
    Ingest raw sensor telemetry metrics (vibration, strain, tilt, soil moisture, rainfall).
    Evaluates safety thresholds and automatically triggers an alert if thresholds are exceeded.
    """
    try:
        telemetry_coll = get_telemetry_collection()
        alerts_coll = get_alerts_collection()

        # Calculate lightweight SDI score from telemetry inputs
        vib_score = min(100.0, (data.vibration_hz / 25.0) * 100.0)
        tilt_score = min(100.0, (abs(data.tilt_degrees) / 5.0) * 100.0)
        strain_score = min(100.0, (data.strain_microstrain / 1200.0) * 100.0)
        calculated_sdi = round((vib_score * 0.35) + (tilt_score * 0.35) + (strain_score * 0.30), 2)

        # Build telemetry record
        record_doc = data.model_dump()
        record_doc["sdi_score"] = calculated_sdi
        record_doc["created_at"] = datetime.now(timezone.utc)

        result = await telemetry_coll.insert_one(record_doc)
        telemetry_id = str(result.inserted_id)

        # Check if alert should be triggered
        alert_create_payload = AlertEngine.evaluate_telemetry(data, sdi_score=calculated_sdi)
        triggered_alert = None

        if alert_create_payload:
            alert_code = AlertEngine.generate_alert_code()
            alert_doc = alert_create_payload.model_dump()
            alert_doc["_id"] = alert_code
            alert_doc["alert_code"] = alert_code
            alert_doc["status"] = "PENDING"
            alert_doc["escalation_level"] = 1
            alert_doc["escalation_history"] = []
            alert_doc["created_at"] = datetime.now(timezone.utc)
            alert_doc["updated_at"] = datetime.now(timezone.utc)

            await alerts_coll.insert_one(alert_doc)
            triggered_alert = alert_code

        return {
            "status": "success",
            "message": "Raw telemetry ingested successfully",
            "telemetry_id": telemetry_id,
            "calculated_sdi": calculated_sdi,
            "triggered_alert_code": triggered_alert
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to ingest raw telemetry: {str(e)}")

@router.post("/sdi", status_code=status.HTTP_201_CREATED)
async def submit_sdi_report(data: SDIReportInput):
    """Submit pre-computed Structural Disruption Index (SDI) report."""
    try:
        telemetry_coll = get_telemetry_collection()
        doc = data.model_dump()
        doc["created_at"] = datetime.now(timezone.utc)

        res = await telemetry_coll.insert_one(doc)
        return {
            "status": "success",
            "message": "SDI report registered",
            "record_id": str(res.inserted_id),
            "infra_id": data.infra_id,
            "sdi_score": data.sdi_score
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save SDI report: {str(e)}")

# ---------------------------------------------------------------------------
# GET /status — latest telemetry reading, fully enriched
# ---------------------------------------------------------------------------
@router.get(
    "/status",
    summary="Latest telemetry status",
    description=(
        "Returns the most recent SDI telemetry document enriched with alert "
        "classification, hex colour, per-domain infrastructure risks, and a "
        "component-level anomaly explanation. Returns 404 if no data has been "
        "ingested yet."
    ),
)
async def get_latest_status() -> Dict[str, Any]:
    """Fetch the most recent telemetry document and enrich it."""
    try:
        collection = get_telemetry_collection()

        doc = await collection.find_one(
            {},
            sort=[("timestamp", -1)],
        )

        if doc is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"error": "no data yet"},
            )

        doc["_id"] = str(doc["_id"])

        sdi_score: float = float(doc.get("sdi_score", 0.0))
        components: dict = doc.get("components", {})

        alert_level = classify_alert(sdi_score)

        return {
            **doc,
            "alert_level":          alert_level,
            "alert_color":          get_alert_color(alert_level),
            "infrastructure_risks": await map_infrastructure_risk(doc),
            "why":                  await explain_alert(doc),
            "system_status": {
                "current_event": get_current_event_status(doc),
                "alert_level": get_alert_status(doc),
                "swis_telemetry": get_telemetry_status(doc),
                "data_sources": get_data_source_status(doc),
            }
        }

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch latest telemetry status: {exc}",
        )


# ---------------------------------------------------------------------------
# GET /history — SDI time-series for charts (Person C)
# ---------------------------------------------------------------------------
@router.get(
    "/history",
    summary="SDI telemetry history for charts",
    description=(
        "Returns the last *N* telemetry documents (sorted by timestamp "
        "descending), each including ``sdi_score``, ``timestamp``, and "
        "``alert_level``. Designed for front-end time-series charts."
    ),
)
async def get_sdi_history(
    limit: int = Query(
        default=50,
        ge=1,
        le=200,
        description="Number of records to return (1–200, default 50)",
    ),
) -> List[Dict[str, Any]]:
    """Return the most recent N SDI telemetry records for chart rendering."""
    try:
        collection = get_telemetry_collection()

        cursor = collection.find(
            {},
            projection={"_id": 1, "sdi_score": 1, "timestamp": 1, "confidence": 1},
            sort=[("timestamp", -1)],
        ).limit(limit)

        records: List[Dict[str, Any]] = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            sdi = float(doc.get("sdi_score", 0.0))
            doc["alert_level"] = classify_alert(sdi)
            records.append(doc)

        return records

    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch telemetry history: {exc}",
        )


# ---------------------------------------------------------------------------
# GET /history/raw — original infra-sensor history (kept for back-compat)
# ---------------------------------------------------------------------------
@router.get("/history/raw", response_model=List[TelemetryRecord])
async def get_raw_telemetry_history(
    infra_id: Optional[str] = Query(None, description="Filter by Infrastructure ID"),
    sensor_id: Optional[str] = Query(None, description="Filter by Sensor ID"),
    limit: int = Query(20, ge=1, le=100),
):
    """Retrieve recent raw sensor telemetry records (vibration, strain, tilt …)."""
    try:
        telemetry_coll = get_telemetry_collection()
        query: Dict[str, Any] = {}
        if infra_id:
            query["infra_id"] = infra_id
        if sensor_id:
            query["sensor_id"] = sensor_id

        cursor = telemetry_coll.find(query).sort("created_at", -1).limit(limit)
        records = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            records.append(doc)
        return records
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching raw telemetry history: {exc}",
        )


# ---------------------------------------------------------------------------
# GET /events/{event_id} — Fetch specific event by event_id
# ---------------------------------------------------------------------------
@router.get("/events/{event_id}", response_model=SpaceWeatherEventRecord)
async def get_event_by_id(event_id: str):
    """Retrieve a specific telemetry event by its event_id."""
    try:
        collection = get_telemetry_collection()
        doc = await collection.find_one({"event_id": event_id})
        if doc is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Event '{event_id}' not found.",
            )
        doc["_id"] = str(doc["_id"])
        return SpaceWeatherEventRecord(**doc)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching event: {exc}",
        )
