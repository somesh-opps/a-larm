from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict

# ==========================================
# Enums
# ==========================================

class AlertSeverity(str, Enum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"

class AlertStatus(str, Enum):
    PENDING = "PENDING"
    ACTIVE = "ACTIVE"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    ESCALATED = "ESCALATED"
    RESOLVED = "RESOLVED"

class AlertCategory(str, Enum):
    STRUCTURAL_STABILITY = "STRUCTURAL_STABILITY"
    LANDSLIDE_WARNING = "LANDSLIDE_WARNING"
    SEISMIC_ANOMALY = "SEISMIC_ANOMALY"
    FLOOD_INUNDATION = "FLOOD_INUNDATION"
    VIBRATION_EXCEEDED = "VIBRATION_EXCEEDED"
    STRAIN_THRESHOLD = "STRAIN_THRESHOLD"

class RiskCategory(str, Enum):
    EXTREME = "EXTREME"
    HIGH = "HIGH"
    MODERATE = "MODERATE"
    LOW = "LOW"

class InfraType(str, Enum):
    RAILWAY = "RAILWAY"
    HIGHWAY = "HIGHWAY"
    BRIDGE = "BRIDGE"
    TUNNEL = "TUNNEL"
    DAM = "DAM"
    POWER_GRID = "POWER_GRID"

class IndianRegion(str, Enum):
    WESTERN_GHATS = "WESTERN_GHATS"
    HIMALAYAN_CORRIDOR = "HIMALAYAN_CORRIDOR"
    KONKAN_RAILWAY = "KONKAN_RAILWAY"
    DECCAN_PLATEAU = "DECCAN_PLATEAU"
    COASTAL_BELT = "COASTAL_BELT"
    INDO_GANGETIC_PLAIN = "INDO_GANGETIC_PLAIN"

# ==========================================
# Telemetry & SDI Models
# ==========================================

# ── SpaceWeatherEvent schema (Person A) ────────────────────────────────────

class ValueZScore(BaseModel):
    value: Optional[float] = None
    z_score: Optional[float] = None

class SolarWind(BaseModel):
    density: ValueZScore
    speed: ValueZScore
    thermal_speed: ValueZScore

class Geomagnetic(BaseModel):
    kp: Optional[float] = None
    ap: Optional[float] = None
    kp_z_score: Optional[float] = None
    activity_level: Optional[str] = None

class MlAnomaly(BaseModel):
    anomaly_score: Optional[float] = None
    anomaly_points: Optional[int] = None

class Components(BaseModel):
    solar_wind: Optional[SolarWind] = None
    alpha_proton_ratio: Optional[ValueZScore] = None
    proton_flux: Optional[ValueZScore] = None
    magnetic_field_bz: Optional[ValueZScore] = None
    geomagnetic: Optional[Geomagnetic] = None
    ml_anomaly: Optional[MlAnomaly] = None

class EventSummary(BaseModel):
    duration_minutes: Optional[float] = None
    peak_solar_wind_speed: Optional[float] = None
    peak_density: Optional[float] = None
    peak_thermal_speed: Optional[float] = None
    peak_kp: Optional[float] = None
    peak_ap: Optional[float] = None

class SpaceWeatherEvent(BaseModel):
    event_id: str
    timestamp: str
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    sdi_score: float
    confidence: float
    severity: Optional[str] = None
    event_type: Optional[str] = None
    components: Components
    event_summary: Optional[EventSummary] = None
    drivers: Optional[List[str]] = None
    data_sources: Optional[List[str]] = None

class SpaceWeatherEventRecord(SpaceWeatherEvent):
    """Response shape for a persisted /ingest document."""
    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., alias="_id", description="MongoDB ObjectId as string")
    received_at: Optional[str] = Field(None, description="UTC ISO timestamp of when the server received the payload")
    ingested_at: datetime
    intelligence: Optional[Dict[str, Any]] = None

# ── end SpaceWeatherEvent schema ─────────────────────────────────────────────


class Location(BaseModel):
    latitude: float = Field(..., example=18.9220)
    longitude: float = Field(..., example=72.8347)
    state: str = Field(..., example="Maharashtra")
    district: Optional[str] = Field(None, example="Raigad")

class RawTelemetryInput(BaseModel):
    sensor_id: str = Field(..., example="SENS-MH-042")
    infra_id: str = Field(..., example="INFRA-KONKAN-BR-12")
    infra_type: InfraType = Field(default=InfraType.BRIDGE)
    location: Location
    vibration_hz: float = Field(..., ge=0.0, description="Vibration frequency in Hz")
    tilt_degrees: float = Field(..., description="Structural tilt angle in degrees")
    strain_microstrain: float = Field(..., description="Structural strain in microstrain units")
    soil_moisture_pct: float = Field(..., ge=0.0, le=100.0, description="Soil moisture percentage")
    rainfall_mm_24h: float = Field(..., ge=0.0, description="24-hour rainfall in mm")
    temperature_c: float = Field(..., description="Ambient temperature in Celsius")
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SDIReportInput(BaseModel):
    infra_id: str = Field(..., example="INFRA-KONKAN-BR-12")
    sdi_score: float = Field(..., ge=0.0, le=100.0, description="Structural Disruption Index (0-100 scale)")
    vulnerability_factors: Dict[str, float] = Field(
        default_factory=dict,
        example={"vibration_risk": 0.8, "moisture_risk": 0.6, "tilt_risk": 0.75}
    )
    notes: Optional[str] = Field(None, example="Automated SDI calculation post heavy rainfall")
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TelemetryRecord(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: Optional[str] = Field(None, alias="_id")
    sensor_id: str
    infra_id: str
    infra_type: InfraType
    location: Location
    vibration_hz: float
    tilt_degrees: float
    strain_microstrain: float
    soil_moisture_pct: float
    rainfall_mm_24h: float
    temperature_c: float
    sdi_score: Optional[float] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ==========================================
# Alert Models
# ==========================================

class EscalationHistoryItem(BaseModel):
    level: int = Field(..., example=1, description="Escalation level (1: Local, 2: District, 3: National)")
    recipient_role: str = Field(..., example="District Disaster Management Authority")
    escalated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    reason: str = Field(..., example="Alert unacknowledged for > 15 minutes in CRITICAL state")

class AlertCreate(BaseModel):
    infra_id: str = Field(..., example="INFRA-KONKAN-BR-12")
    infra_name: str = Field(..., example="Zuari River Bridge Corridor")
    category: AlertCategory = Field(..., example=AlertCategory.STRUCTURAL_STABILITY)
    severity: AlertSeverity = Field(..., example=AlertSeverity.CRITICAL)
    location: Location
    sdi_score: float = Field(..., ge=0.0, le=100.0)
    trigger_reason: str = Field(..., example="SDI score 84.5 exceeded critical threshold (75.0)")
    telemetry_snapshot: Dict[str, Any] = Field(default_factory=dict)

class AlertStatusUpdate(BaseModel):
    status: AlertStatus
    updated_by: str = Field(..., example="operator_admin_01")
    comment: Optional[str] = Field(None, example="Field inspection dispatched to location")

class AlertResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., alias="_id")
    alert_code: str = Field(..., example="ALARM-2026-0808-001")
    infra_id: str
    infra_name: str
    category: AlertCategory
    severity: AlertSeverity
    status: AlertStatus
    location: Location
    sdi_score: float
    trigger_reason: str
    telemetry_snapshot: Dict[str, Any]
    escalation_level: int = 1
    escalation_history: List[EscalationHistoryItem] = []
    explanation: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

# ==========================================
# Infrastructure Risk Models
# ==========================================

class InfraRiskZone(BaseModel):
    zone_id: str = Field(..., example="ZONE-WG-MH-01")
    zone_name: str = Field(..., example="Western Ghats Slope Hazard Zone - Lonavala Ghat")
    state: str = Field(..., example="Maharashtra")
    region_type: IndianRegion = Field(..., example=IndianRegion.WESTERN_GHATS)
    seismic_zone: str = Field(..., example="Zone IV", description="BIS Seismic Zone II to V")
    monsoon_vulnerability_score: float = Field(..., ge=0.0, le=1.0, example=0.85)
    primary_infra_types: List[InfraType] = Field(default_factory=list)
    baseline_risk_score: float = Field(..., ge=0.0, le=100.0, example=65.0)

class RiskEvaluationInput(BaseModel):
    zone_id: str = Field(..., example="ZONE-WG-MH-01")
    infra_id: str = Field(..., example="INFRA-KONKAN-BR-12")
    current_sdi: float = Field(..., ge=0.0, le=100.0, example=78.2)
    rainfall_24h_mm: float = Field(..., ge=0.0, example=120.5)
    vibration_hz: float = Field(..., ge=0.0, example=12.4)
    ground_tilt_deg: float = Field(..., example=3.2)

class RiskEvaluationResult(BaseModel):
    zone_id: str
    infra_id: str
    composite_risk_score: float = Field(..., ge=0.0, le=100.0, description="Dynamic composite risk score")
    risk_category: RiskCategory
    geological_risk_factor: float
    telemetry_risk_factor: float
    advisory: str
    evaluated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ==========================================
# Explainer Models
# ==========================================

class ExplainAlertRequest(BaseModel):
    alert_id: Optional[str] = None
    telemetry: Optional[Dict[str, Any]] = None
    infra_details: Optional[Dict[str, Any]] = None

class ExplainAlertResponse(BaseModel):
    alert_id: Optional[str] = None
    root_cause_analysis: str
    cascading_hazards: List[str]
    recommended_actions: List[str]
    confidence_score: float
    llm_key_used: str
    generated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
