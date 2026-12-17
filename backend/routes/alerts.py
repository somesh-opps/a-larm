from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from datetime import datetime, timezone

try:
    from backend.models import (
        AlertCreate, AlertResponse, AlertStatusUpdate, AlertStatus, AlertSeverity
    )
    from backend.db import get_alerts_collection
    from backend.services.alert_engine import AlertEngine
    from backend.services.explainer import AlertExplainerService
except ImportError:
    from models import (
        AlertCreate, AlertResponse, AlertStatusUpdate, AlertStatus, AlertSeverity
    )
    from db import get_alerts_collection
    from services.alert_engine import AlertEngine
    from services.explainer import AlertExplainerService

router = APIRouter(prefix="/api/alerts", tags=["Alert State & Escalation"])

@router.post("", response_model=AlertResponse, status_code=status.HTTP_201_CREATED)
async def create_alert(payload: AlertCreate):
    """Manually trigger or ingest a new alert."""
    try:
        alerts_coll = get_alerts_collection()
        alert_code = AlertEngine.generate_alert_code()
        
        doc = payload.model_dump()
        doc["_id"] = alert_code
        doc["alert_code"] = alert_code
        doc["status"] = AlertStatus.PENDING
        doc["escalation_level"] = 1
        doc["escalation_history"] = []
        doc["explanation"] = None
        doc["created_at"] = datetime.now(timezone.utc)
        doc["updated_at"] = datetime.now(timezone.utc)

        await alerts_coll.insert_one(doc)
        doc["id"] = doc["_id"]
        return doc
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create alert: {str(e)}")

@router.get("", response_model=List[AlertResponse])
async def list_alerts(
    status_filter: Optional[AlertStatus] = Query(None, alias="status"),
    severity_filter: Optional[AlertSeverity] = Query(None, alias="severity"),
    infra_id: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100)
):
    """Fetch alerts with optional status, severity, or infrastructure filters."""
    try:
        alerts_coll = get_alerts_collection()
        query = {}
        if status_filter:
            query["status"] = status_filter
        if severity_filter:
            query["severity"] = severity_filter
        if infra_id:
            query["infra_id"] = infra_id

        cursor = alerts_coll.find(query).sort("created_at", -1).limit(limit)
        alerts = []
        async for doc in cursor:
            doc["id"] = str(doc["_id"])
            alerts.append(doc)
        return alerts
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listing alerts: {str(e)}")

@router.get("/{alert_id}", response_model=AlertResponse)
async def get_alert(alert_id: str):
    """Get single alert details by ID or alert code."""
    alerts_coll = get_alerts_collection()
    doc = await alerts_coll.find_one({"$or": [{"_id": alert_id}, {"alert_code": alert_id}]})
    if not doc:
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")
    doc["id"] = str(doc["_id"])
    return doc

@router.patch("/{alert_id}/status", response_model=AlertResponse)
async def update_alert_status(alert_id: str, update: AlertStatusUpdate):
    """Update alert status (e.g. ACKNOWLEDGED, ESCALATED, RESOLVED)."""
    alerts_coll = get_alerts_collection()
    doc = await alerts_coll.find_one({"$or": [{"_id": alert_id}, {"alert_code": alert_id}]})
    if not doc:
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")

    new_status = update.status
    history = doc.get("escalation_history", [])
    
    # Record status change in history
    history.append({
        "level": doc.get("escalation_level", 1),
        "recipient_role": update.updated_by,
        "escalated_at": datetime.now(timezone.utc).isoformat(),
        "reason": f"Status transition to {new_status}: {update.comment or 'Manual status update'}"
    })

    update_fields = {
        "status": new_status,
        "escalation_history": history,
        "updated_at": datetime.now(timezone.utc)
    }

    await alerts_coll.update_one({"_id": doc["_id"]}, {"$set": update_fields})
    updated_doc = await alerts_coll.find_one({"_id": doc["_id"]})
    updated_doc["id"] = str(updated_doc["_id"])
    return updated_doc

@router.post("/{alert_id}/explain")
async def explain_alert(alert_id: str):
    """
    Triggers Groq AI breakdown ('Why this alert occurred') with key rotation,
    returning root cause, cascading hazards, and recommended emergency actions.
    """
    alerts_coll = get_alerts_collection()
    doc = await alerts_coll.find_one({"$or": [{"_id": alert_id}, {"alert_code": alert_id}]})
    if not doc:
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")

    explanation = await AlertExplainerService.explain_alert(doc)

    # Store explanation into MongoDB document
    await alerts_coll.update_one(
        {"_id": doc["_id"]},
        {"$set": {"explanation": explanation, "updated_at": datetime.now(timezone.utc)}}
    )

    return {
        "status": "success",
        "alert_id": alert_id,
        "explanation": explanation
    }


# ===========================================================================
# Intelligence briefing endpoints (Groq LLM, key-rotating)
# ===========================================================================

try:
    from backend.db import get_telemetry_collection
    from backend.services.alert_engine import classify_alert, get_alert_color
    from backend.services.risk_engine import map_infrastructure_risk
    from backend.services.explainer import explain_alert
    from backend.services.intelligence import generate_intelligence_briefing
except ImportError:
    from db import get_telemetry_collection
    from services.alert_engine import classify_alert, get_alert_color, get_alert_status, get_telemetry_status, get_data_source_status
    from services.risk_engine import map_infrastructure_risk, get_current_event_status
    from services.explainer import explain_alert
    from services.intelligence import generate_intelligence_briefing

intelligence_router = APIRouter(
    prefix="/api/intelligence",
    tags=["Intelligence Briefings"],
)


async def _enrich_event(doc: dict) -> dict:
    """
    Apply the same enrichment pipeline used by GET /api/telemetry/status:
    alert_level, alert_color, infrastructure_risks, why.
    """
    doc["_id"] = str(doc["_id"])
    sdi_score: float = float(doc.get("sdi_score", 0.0))
    components: dict = doc.get("components", {})
    doc["alert_level"]          = classify_alert(sdi_score)
    doc["alert_color"]          = get_alert_color(doc["alert_level"])
    doc["infrastructure_risks"] = await map_infrastructure_risk(doc)
    doc["why"]                  = await explain_alert(doc)
    doc["system_status"] = {
        "current_event": get_current_event_status(doc),
        "alert_level": get_alert_status(doc),
        "swis_telemetry": get_telemetry_status(doc),
        "data_sources": get_data_source_status(doc),
    }
    return doc


# NOTE: /latest MUST be declared before /{episode_id} so FastAPI does not
# treat the literal string "latest" as an episode_id path parameter.

@intelligence_router.get(
    "/latest",
    summary="LLM briefing for the most recent telemetry event",
    description=(
        "Returns the pre-generated Groq intelligence briefing stored on the "
        "latest SDI telemetry document (written at ingest time). "
        "Falls back to a live Groq call only if the document was ingested "
        "before pre-generation was introduced. "
        "Designed for the live dashboard poll loop (Person C) — zero live "
        "Groq calls during normal operation."
    ),
)
async def get_intelligence_latest():
    """Return the pre-stored LLM briefing for the most recent telemetry event."""
    try:
        collection = get_telemetry_collection()
        doc = await collection.find_one({}, sort=[("timestamp", -1)])

        if doc is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No telemetry data found.",
            )

        # ── Fast path: briefing was pre-generated at ingest time ──────────────
        if "intelligence" in doc and doc["intelligence"]:
            return doc["intelligence"]

        # ── Fallback: live Groq call for documents ingested before this change ─
        enriched = await _enrich_event(doc)
        briefing = await generate_intelligence_briefing(enriched)

        # Persist retroactively so subsequent calls hit the fast path
        await collection.update_one(
            {"_id": doc["_id"]},
            {"$set": {"intelligence": briefing}},
        )
        return briefing

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate intelligence briefing: {exc}",
        )


@intelligence_router.get(
    "/{event_id}",
    summary="LLM briefing for a specific telemetry event",
    description=(
        "Looks up the telemetry record by its ``event_id`` field, enriches "
        "it, and returns a Groq LLM briefing. Returns 404 if the event is "
        "not found."
    ),
)
async def get_intelligence_by_event(event_id: str):
    """Return an LLM briefing for a telemetry event identified by event_id."""
    try:
        collection = get_telemetry_collection()
        doc = await collection.find_one({"event_id": event_id})

        if doc is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Event '{event_id}' not found.",
            )

        enriched = await _enrich_event(doc)
        briefing = await generate_intelligence_briefing(enriched)
        return briefing

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate intelligence briefing: {exc}",
        )
