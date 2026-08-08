import json
import logging
from typing import List, Dict, Optional
from groq import Groq, RateLimitError

try:
    from backend.services.intelligence import _next_key, _key_pool
except ImportError:
    from services.intelligence import _next_key, _key_pool

logger = logging.getLogger(__name__)
try:
    from backend.models import (
        InfraRiskZone, IndianRegion, InfraType, RiskCategory,
        RiskEvaluationInput, RiskEvaluationResult
    )
except ImportError:
    from models import (
        InfraRiskZone, IndianRegion, InfraType, RiskCategory,
        RiskEvaluationInput, RiskEvaluationResult
    )

# Predefined India Infrastructure & Geological Risk Zones
PREDEFINED_INDIAN_RISK_ZONES: Dict[str, InfraRiskZone] = {
    "ZONE-WG-MH-01": InfraRiskZone(
        zone_id="ZONE-WG-MH-01",
        zone_name="Western Ghats Landslide Corridor - Konkan Railway & Bhor Ghat",
        state="Maharashtra",
        region_type=IndianRegion.WESTERN_GHATS,
        seismic_zone="Zone III",
        monsoon_vulnerability_score=0.90,
        primary_infra_types=[InfraType.RAILWAY, InfraType.HIGHWAY, InfraType.TUNNEL],
        baseline_risk_score=68.5
    ),
    "ZONE-HIM-UK-02": InfraRiskZone(
        zone_id="ZONE-HIM-UK-02",
        zone_name="Himalayan Seismic & Flash Flood Sector - Alaknanda Basin",
        state="Uttarakhand",
        region_type=IndianRegion.HIMALAYAN_CORRIDOR,
        seismic_zone="Zone V",
        monsoon_vulnerability_score=0.95,
        primary_infra_types=[InfraType.BRIDGE, InfraType.DAM, InfraType.HIGHWAY],
        baseline_risk_score=75.0
    ),
    "ZONE-COAST-OD-03": InfraRiskZone(
        zone_id="ZONE-COAST-OD-03",
        zone_name="Eastern Coastal Inundation & Wind Belt - Paradeep Corridor",
        state="Odisha",
        region_type=IndianRegion.COASTAL_BELT,
        seismic_zone="Zone II",
        monsoon_vulnerability_score=0.85,
        primary_infra_types=[InfraType.POWER_GRID, InfraType.RAILWAY],
        baseline_risk_score=55.0
    ),
    "ZONE-DECCAN-TG-04": InfraRiskZone(
        zone_id="ZONE-DECCAN-TG-04",
        zone_name="Godavari Basin Heavy Freight & Railway Transit",
        state="Telangana",
        region_type=IndianRegion.DECCAN_PLATEAU,
        seismic_zone="Zone II",
        monsoon_vulnerability_score=0.60,
        primary_infra_types=[InfraType.RAILWAY, InfraType.BRIDGE],
        baseline_risk_score=40.0
    )
}

class RiskEngine:
    """Service to evaluate dynamic infrastructure risk for Indian regions."""

    @staticmethod
    def get_all_risk_zones() -> List[InfraRiskZone]:
        return list(PREDEFINED_INDIAN_RISK_ZONES.values())

    @staticmethod
    def get_risk_zone(zone_id: str) -> Optional[InfraRiskZone]:
        return PREDEFINED_INDIAN_RISK_ZONES.get(zone_id)

    @classmethod
    def evaluate_risk(cls, input_data: RiskEvaluationInput) -> RiskEvaluationResult:
        zone = cls.get_risk_zone(input_data.zone_id)
        baseline_score = zone.baseline_risk_score if zone else 50.0
        monsoon_vuln = zone.monsoon_vulnerability_score if zone else 0.5

        # 1. SDI weight (0-100 scale) -> 40%
        sdi_factor = input_data.current_sdi

        # 2. Environmental / Rainfall weight (e.g. 200mm = max factor 100) -> 20%
        rainfall_factor = min(100.0, (input_data.rainfall_24h_mm / 150.0) * 100.0 * monsoon_vuln)

        # 3. Dynamic tilt & vibration factor -> 20%
        # Vibration > 20Hz or Tilt > 5 deg is extreme
        vib_factor = min(100.0, (input_data.vibration_hz / 20.0) * 100.0)
        tilt_factor = min(100.0, (abs(input_data.ground_tilt_deg) / 5.0) * 100.0)
        kinematic_factor = (vib_factor * 0.5) + (tilt_factor * 0.5)

        # 4. Composite Risk Score Calculation
        composite_score = (
            (baseline_score * 0.20) +
            (sdi_factor * 0.40) +
            (rainfall_factor * 0.20) +
            (kinematic_factor * 0.20)
        )
        composite_score = round(min(100.0, max(0.0, composite_score)), 2)

        # Map to Risk Category
        if composite_score >= 80.0:
            category = RiskCategory.EXTREME
            advisory = (
                f"CRITICAL IMMINENT RISK: Composite score {composite_score}. "
                f"Immediate traffic halt & emergency evacuation advisory issued for {input_data.infra_id}. "
                f"Notify State Disaster Response Force (SDRF) & National Disaster Management Authority (NDMA)."
            )
        elif composite_score >= 60.0:
            category = RiskCategory.HIGH
            advisory = (
                f"HIGH RISK ALERT: Composite score {composite_score}. "
                f"Issue speed restrictions (30 km/h) & dispatch immediate engineering inspection team to {input_data.infra_id}."
            )
        elif composite_score >= 40.0:
            category = RiskCategory.MODERATE
            advisory = (
                f"MODERATE RISK: Composite score {composite_score}. "
                f"Increase telemetry sensor sampling rate to 1-minute intervals for {input_data.infra_id}."
            )
        else:
            category = RiskCategory.LOW
            advisory = f"NORMAL OPERATIONAL PARAMETERS: Composite score {composite_score} for {input_data.infra_id}."

        return RiskEvaluationResult(
            zone_id=input_data.zone_id,
            infra_id=input_data.infra_id,
            composite_risk_score=composite_score,
            risk_category=category,
            geological_risk_factor=round(baseline_score, 2),
            telemetry_risk_factor=round(sdi_factor, 2),
            advisory=advisory
        )


# ---------------------------------------------------------------------------
# Infrastructure-domain impact mapping
# ---------------------------------------------------------------------------

async def map_infrastructure_risk(event: dict) -> dict:
    """
    Map an event containing an SDI score and components to per-domain risk levels using Groq LLM.
    Returns a dictionary with keys: gnss_gps, hf_radio, power_grid, satellite_ops.
    Each key contains a 'level' (LOW, MODERATE, HIGH, EXTREME) and 'detail'.
    """
    sdi_score = event.get("sdi_score", 0)
    if sdi_score < 30:
        return {
            "gnss_gps": {"level": "LOW", "detail": "Normal GNSS/GPS operations"},
            "hf_radio": {"level": "LOW", "detail": "Normal HF radio communications"},
            "power_grid": {"level": "LOW", "detail": "Normal power grid operations"},
            "satellite_ops": {"level": "LOW", "detail": "Normal satellite operations"}
        }

    components = event.get("components") or {}
    
    geomagnetic = components.get("geomagnetic") or {}
    kp = geomagnetic.get("kp") or 0
    ap = geomagnetic.get("ap") or 0
    activity_level = geomagnetic.get("activity_level") or ""
    
    magnetic_field_bz = components.get("magnetic_field_bz") or {}
    bz_value = magnetic_field_bz.get("value") or 0
    
    solar_wind = components.get("solar_wind") or {}
    sw_speed = (solar_wind.get("speed") or {}).get("value") or 0

    system_prompt = (
        "You are an infrastructure risk assessment AI for Indian space and ground systems. "
        "Evaluate the risk for four domains: gnss_gps, hf_radio, power_grid, satellite_ops. "
        "Output ONLY a valid JSON object with those four keys. "
        "Each key must have a 'level' (LOW, MODERATE, HIGH, EXTREME) and a 'detail' (string, max 20 words). "
        "Mention specific Indian infrastructure like NAVIC, POSOCO, IndiGo polar routes, or RISAT/Cartosat."
    )

    user_prompt = f"""
Space weather parameters:
- SDI Score: {sdi_score}
- Kp Index: {kp}
- Ap Index: {ap}
- Geomagnetic Activity: {activity_level}
- Magnetic Field Bz: {bz_value} nT
- Solar Wind Speed: {sw_speed} km/s

Provide the risk assessment JSON.
"""

    tried: set[str] = set()
    model = "llama-3.3-70b-versatile"

    try:
        while True:
            key = _next_key(exclude=tried)
            if key is None:
                logger.warning("risk_engine: all Groq API keys exhausted — using fallback")
                break

            tried.add(key)
            
            try:
                client = Groq(api_key=key)
                completion = client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user",   "content": user_prompt},
                    ],
                    response_format={"type": "json_object"},
                    max_tokens=300,
                )
                response_text = completion.choices[0].message.content.strip()
                result = json.loads(response_text)
                
                # Ensure all keys are present
                for k in ["gnss_gps", "hf_radio", "power_grid", "satellite_ops"]:
                    if k not in result:
                        result[k] = {"level": "LOW", "detail": "Normal operations"}
                
                logger.info("risk_engine: infrastructure risk generated via Groq API")
                return result

            except RateLimitError:
                logger.warning("risk_engine: rate limit hit — rotating to next key")
                continue

            except json.JSONDecodeError:
                logger.warning("risk_engine: invalid JSON from model, falling back")
                break

    except Exception as exc:
        logger.error("risk_engine: unexpected error — %s", exc)

    # ── Static fallback (Rule-based) ──────────────────────────────────────────
    if kp >= 5 or abs(bz_value) > 10:
        gnss_gps = {"level": "HIGH", "detail": "GPS accuracy degraded 5–20m; NAVIC signal integrity reduced"}
    elif kp >= 3:
        gnss_gps = {"level": "MODERATE", "detail": "Minor GPS drift possible; monitor NAVIC applications"}
    else:
        gnss_gps = {"level": "LOW", "detail": "Normal GPS and NAVIC operations"}

    if kp >= 7:
        hf_radio = {"level": "HIGH", "detail": "HF radio blackout on IndiGo/Air India polar routes"}
    elif kp >= 5:
        hf_radio = {"level": "MODERATE", "detail": "HF comms degraded on polar routes"}
    else:
        hf_radio = {"level": "LOW", "detail": "Normal HF radio conditions"}

    if ap >= 100 or activity_level == "STRONG_STORM":
        power_grid = {"level": "HIGH", "detail": "GIC elevated — Northern Grid operators notify POSOCO"}
    elif ap >= 50:
        power_grid = {"level": "MODERATE", "detail": "GIC watch active; northern grid operators monitor"}
    else:
        power_grid = {"level": "LOW", "detail": "Normal grid conditions"}

    if sw_speed >= 600 or sdi_score >= 70:
        satellite_ops = {"level": "HIGH", "detail": "Elevated drag for RISAT-2B and Cartosat series"}
    elif sw_speed >= 450:
        satellite_ops = {"level": "MODERATE", "detail": "Moderate drag enhancement; monitor LEO telemetry"}
    else:
        satellite_ops = {"level": "LOW", "detail": "Normal satellite operations"}

    return {
        "gnss_gps":      gnss_gps,
        "hf_radio":      hf_radio,
        "power_grid":    power_grid,
        "satellite_ops": satellite_ops,
    }

def get_current_event_status(event: dict) -> dict:
    components = event.get("components") or {}
    geomagnetic = components.get("geomagnetic") or {}
    kp = geomagnetic.get("kp") or 0
    sdi_score = event.get("sdi_score", 0)

    if kp >= 7 or sdi_score >= 80:
        return {"text": "GEOMAGNETIC STORM ACTIVE", "color": "#E74C3C", "pulse": True}
    elif kp >= 5 or sdi_score >= 50:
        return {"text": "CANDIDATE EVENT ACTIVE", "color": "#F39C12", "pulse": True}
    return {"text": "NO ACTIVE EVENT", "color": "#2ECC71", "pulse": False}
