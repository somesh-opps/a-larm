import logging
from typing import Any, Dict
from fastapi import APIRouter

try:
    from backend.routes.telemetry import get_latest_status, get_sdi_history
    from backend.routes.alerts import get_intelligence_latest
except ImportError:
    from routes.telemetry import get_latest_status, get_sdi_history
    from routes.alerts import get_intelligence_latest

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])
logger = logging.getLogger("spaceweather.dashboard")

@router.get("/summary")
async def get_dashboard_summary() -> Dict[str, Any]:
    """Aggregate endpoint to fetch health, status, history, and intelligence in one call."""
    health = {"status": "ok"}
    
    status_data = None
    try:
        status_data = await get_latest_status()
    except Exception as exc:
        logger.warning(f"Failed to fetch latest status for summary: {exc}")
    
    history_data = []
    try:
        history_data = await get_sdi_history(limit=60)
    except Exception as exc:
        logger.warning(f"Failed to fetch history for summary: {exc}")
        
    intelligence_data = None
    try:
        intelligence_data = await get_intelligence_latest()
    except Exception as exc:
        logger.warning(f"Failed to fetch intelligence for summary: {exc}")

    return {
        "health": health,
        "status": status_data,
        "history": history_data,
        "intelligence": intelligence_data
    }
