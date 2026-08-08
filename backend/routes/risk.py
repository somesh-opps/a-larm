from typing import List
from fastapi import APIRouter, HTTPException, Query, status

try:
    from backend.models import InfraRiskZone, RiskEvaluationInput, RiskEvaluationResult
    from backend.services.risk_engine import RiskEngine
except ImportError:
    from models import InfraRiskZone, RiskEvaluationInput, RiskEvaluationResult
    from services.risk_engine import RiskEngine

router = APIRouter(prefix="/api/risk", tags=["Infrastructure Risk Engine"])

@router.get("/infra", response_model=List[InfraRiskZone])
async def list_infra_risk_zones():
    """Retrieve predefined Indian infrastructure risk zones (Western Ghats, Himalayas, Coastal, etc.)."""
    try:
        return RiskEngine.get_all_risk_zones()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch risk zones: {str(e)}")

@router.get("/infra/{zone_id}", response_model=InfraRiskZone)
async def get_infra_risk_zone(zone_id: str):
    """Fetch details for a specific Indian risk zone by ID."""
    zone = RiskEngine.get_risk_zone(zone_id)
    if not zone:
        raise HTTPException(status_code=404, detail=f"Risk zone '{zone_id}' not found.")
    return zone

@router.post("/evaluate", response_model=RiskEvaluationResult)
async def evaluate_realtime_risk(input_data: RiskEvaluationInput):
    """
    Evaluate real-time dynamic infrastructure risk score combining geological baseline,
    SDI telemetry score, 24-hour monsoon rainfall, and ground tilt/vibration parameters.
    """
    try:
        return RiskEngine.evaluate_risk(input_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Risk evaluation failed: {str(e)}")
