import uuid
from datetime import datetime, timezone
from typing import Dict, Any, Optional, Tuple
try:
    from backend.models import (
        AlertCreate, AlertSeverity, AlertStatus, AlertCategory,
        EscalationHistoryItem, RawTelemetryInput, SDIReportInput
    )
except ImportError:
    from models import (
        AlertCreate, AlertSeverity, AlertStatus, AlertCategory,
        EscalationHistoryItem, RawTelemetryInput, SDIReportInput
    )

# Threshold Rules
SDI_CRITICAL_THRESHOLD = 80.0
SDI_HIGH_THRESHOLD = 65.0
SDI_MEDIUM_THRESHOLD = 50.0

VIBRATION_CRITICAL_HZ = 25.0
TILT_CRITICAL_DEG = 4.5
STRAIN_CRITICAL_MICROSTRAIN = 1200.0

class AlertEngine:
    """Escalation & Alert Lifecycle Logic Engine."""

    @staticmethod
    def generate_alert_code() -> str:
        date_str = datetime.now(timezone.utc).strftime("%Y%m%d")
        short_id = uuid.uuid4().hex[:6].upper()
        return f"ALARM-{date_str}-{short_id}"

    @classmethod
    def evaluate_telemetry(cls, telemetry: RawTelemetryInput, sdi_score: Optional[float] = None) -> Optional[AlertCreate]:
        """Evaluates raw telemetry and SDI metrics to trigger alert if safety thresholds are exceeded."""
        reasons = []
        severity = AlertSeverity.LOW
        category = AlertCategory.STRUCTURAL_STABILITY

        effective_sdi = sdi_score if sdi_score is not None else 0.0

        if effective_sdi >= SDI_CRITICAL_THRESHOLD:
            severity = AlertSeverity.CRITICAL
            category = AlertCategory.STRUCTURAL_STABILITY
            reasons.append(f"SDI score ({effective_sdi}) exceeded CRITICAL threshold ({SDI_CRITICAL_THRESHOLD})")
        elif effective_sdi >= SDI_HIGH_THRESHOLD:
            severity = AlertSeverity.HIGH
            category = AlertCategory.STRUCTURAL_STABILITY
            reasons.append(f"SDI score ({effective_sdi}) exceeded HIGH threshold ({SDI_HIGH_THRESHOLD})")

        if telemetry.vibration_hz >= VIBRATION_CRITICAL_HZ:
            if severity != AlertSeverity.CRITICAL:
                severity = AlertSeverity.HIGH
            category = AlertCategory.VIBRATION_EXCEEDED
            reasons.append(f"Vibration ({telemetry.vibration_hz} Hz) exceeded critical threshold ({VIBRATION_CRITICAL_HZ} Hz)")

        if abs(telemetry.tilt_degrees) >= TILT_CRITICAL_DEG:
            if severity != AlertSeverity.CRITICAL:
                severity = AlertSeverity.HIGH
            category = AlertCategory.STRUCTURAL_STABILITY
            reasons.append(f"Tilt ({telemetry.tilt_degrees}°) exceeded safety limit ({TILT_CRITICAL_DEG}°)")

        if telemetry.strain_microstrain >= STRAIN_CRITICAL_MICROSTRAIN:
            if severity != AlertSeverity.CRITICAL:
                severity = AlertSeverity.HIGH
            category = AlertCategory.STRAIN_THRESHOLD
            reasons.append(f"Strain ({telemetry.strain_microstrain} uE) exceeded limit ({STRAIN_CRITICAL_MICROSTRAIN} uE)")

        if not reasons:
            return None

        trigger_reason = " | ".join(reasons)

        return AlertCreate(
            infra_id=telemetry.infra_id,
            infra_name=f"Infrastructure Asset {telemetry.infra_id}",
            category=category,
            severity=severity,
            location=telemetry.location,
            sdi_score=effective_sdi,
            trigger_reason=trigger_reason,
            telemetry_snapshot={
                "vibration_hz": telemetry.vibration_hz,
                "tilt_degrees": telemetry.tilt_degrees,
                "strain_microstrain": telemetry.strain_microstrain,
                "soil_moisture_pct": telemetry.soil_moisture_pct,
                "rainfall_mm_24h": telemetry.rainfall_mm_24h,
                "sensor_id": telemetry.sensor_id
            }
        )

    @classmethod
    def evaluate_escalation(cls, current_level: int, severity: AlertSeverity, status: AlertStatus, minutes_unacknowledged: float) -> Tuple[bool, int, Optional[str], Optional[str]]:
        """
        Multi-tier escalation rules:
        - Tier 1: Local Control Room Operator
        - Tier 2: District Emergency Response Authority (if CRITICAL > 5 mins or HIGH > 15 mins unacknowledged)
        - Tier 3: National Disaster Management Cell (NDMA/SDRF) (if CRITICAL > 15 mins unacknowledged)
        """
        if status in [AlertStatus.RESOLVED, AlertStatus.ACKNOWLEDGED]:
            return False, current_level, None, None

        if current_level == 1:
            if severity == AlertSeverity.CRITICAL and minutes_unacknowledged >= 5.0:
                return True, 2, "District Disaster Management Authority", f"CRITICAL alert unacknowledged for {round(minutes_unacknowledged, 1)} minutes."
            elif severity == AlertSeverity.HIGH and minutes_unacknowledged >= 15.0:
                return True, 2, "District Infrastructure Engineer", f"HIGH severity alert unacknowledged for {round(minutes_unacknowledged, 1)} minutes."

        elif current_level == 2:
            if severity == AlertSeverity.CRITICAL and minutes_unacknowledged >= 15.0:
                return True, 3, "National Emergency Operations Centre (NDMA)", f"CRITICAL alert unacknowledged at District level for {round(minutes_unacknowledged, 1)} minutes."

        return False, current_level, None, None


# ---------------------------------------------------------------------------
# SDI Level Classification
# ---------------------------------------------------------------------------

_ALERT_LEVELS = {
    "NORMAL":   "#2ECC71",
    "WATCH":    "#F39C12",
    "WARNING":  "#E67E22",
    "CRITICAL": "#E74C3C",
}


def classify_alert(sdi_score: float) -> str:
    """
    Map an SDI score to a named alert level.

    Thresholds
    ----------
    NORMAL   : sdi_score < 30
    WATCH    : 30 ≤ sdi_score < 50
    WARNING  : 50 ≤ sdi_score < 70
    CRITICAL : sdi_score ≥ 70
    """
    if sdi_score < 30:
        return "NORMAL"
    if sdi_score < 50:
        return "WATCH"
    if sdi_score < 70:
        return "WARNING"
    return "CRITICAL"


def get_alert_color(level: str) -> str:
    """
    Return the hex colour string for a given alert level.

    Parameters
    ----------
    level : str
        One of ``"NORMAL"``, ``"WATCH"``, ``"WARNING"``, ``"CRITICAL"``.

    Raises
    ------
    ValueError
        If *level* is not a recognised alert level.
    """
    try:
        return _ALERT_LEVELS[level]
    except KeyError:
        valid = ", ".join(_ALERT_LEVELS)
        raise ValueError(
            f"Unknown alert level {level!r}. Valid levels are: {valid}"
        )

def get_alert_status(event: dict) -> dict:
    sdi = event.get("sdi_score", 0.0)
    level = classify_alert(sdi)
    color = get_alert_color(level)
    return {"text": level, "color": color, "pulse": level != "NORMAL"}

def get_telemetry_status(event: dict) -> dict:
    sw = event.get("components", {}).get("solar_wind", {})
    speed = sw.get("speed", {}).get("value")
    if speed is not None:
        return {"text": "LIVE DATA", "color": "#2ECC71", "pulse": False}
    return {"text": "DEMO DATA", "color": "#FFFFFF", "pulse": False}

def get_data_source_status(event: dict) -> dict:
    sources = event.get("data_sources", [])
    text = sources[0] if sources else "ADITYA-L1 SWIS"
    return {"text": text, "color": "#808080", "pulse": False}
