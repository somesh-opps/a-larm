import os
import json
import logging
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from dotenv import load_dotenv

# Configure logger
logger = logging.getLogger("a-larm.explainer")
logger.setLevel(logging.INFO)

load_dotenv()

def get_groq_keys() -> List[str]:
    keys = []
    index = 1
    while True:
        key = os.getenv(f"GROQ_API_KEY_{index}")
        if not key:
            # Also check single GROQ_API_KEY
            if index == 1 and os.getenv("GROQ_API_KEY"):
                keys.append(os.getenv("GROQ_API_KEY"))
            break
        keys.append(key)
        index += 1
    return keys

class GroqKeyManager:
    """Manages rotation across available Groq API keys."""
    def __init__(self):
        self.keys = get_groq_keys()
        self.current_index = 0

    def get_current_key(self) -> Optional[str]:
        if not self.keys:
            return None
        return self.keys[self.current_index]

    def rotate_key(self) -> Optional[str]:
        if not self.keys:
            return None
        self.current_index = (self.current_index + 1) % len(self.keys)
        logger.info(f"Rotated Groq API key to index {self.current_index + 1}/{len(self.keys)}")
        return self.get_current_key()

groq_key_manager = GroqKeyManager()

class AlertExplainerService:
    """AI Explainer service for root cause analysis of infrastructure alerts."""

    @classmethod
    async def explain_alert(
        cls,
        alert_data: Dict[str, Any],
        infra_context: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Generates a breakdown of 'Why this alert occurred' using Groq LLM with key rotation.
        """
        keys = groq_key_manager.keys
        if not keys:
            return cls._generate_fallback_explanation(alert_data, "No Groq API keys configured.")

        prompt = cls._build_prompt(alert_data, infra_context)
        
        # Try keys starting from current index
        start_index = groq_key_manager.current_index
        for attempt in range(len(keys)):
            current_key = groq_key_manager.get_current_key()
            try:
                # Use httpx to call Groq API directly for maximum reliability
                import httpx
                headers = {
                    "Authorization": f"Bearer {current_key}",
                    "Content-Type": "application/json"
                }
                payload = {
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are an expert Structural & Geotechnical Disaster Management AI for Indian Critical Infrastructure (A-LARM). "
                                "Your role is to explain WHY an alert occurred based on telemetry metrics, SDI (Structural Disruption Index), "
                                "and Indian regional factors (Western Ghats, Himalayas, Monsoon, Heavy Rail/Road Corridors). "
                                "You MUST respond strictly in valid JSON format with keys: "
                                "'root_cause_analysis' (string), 'cascading_hazards' (array of strings), "
                                "'recommended_actions' (array of strings), and 'confidence_score' (float between 0.0 and 1.0)."
                            )
                        },
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "response_format": {"type": "json_object"},
                    "temperature": 0.2
                }

                async with httpx.AsyncClient(timeout=15.0) as client:
                    response = await client.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=payload)
                    
                if response.status_code == 200:
                    res_data = response.json()
                    content = res_data["choices"][0]["message"]["content"]
                    parsed = json.loads(content)
                    return {
                        "alert_id": alert_data.get("id") or alert_data.get("_id"),
                        "root_cause_analysis": parsed.get("root_cause_analysis", "Analysis unavailable."),
                        "cascading_hazards": parsed.get("cascading_hazards", []),
                        "recommended_actions": parsed.get("recommended_actions", []),
                        "confidence_score": float(parsed.get("confidence_score", 0.9)),
                        "llm_key_used": f"GROQ_API_KEY_{groq_key_manager.current_index + 1}",
                        "generated_at": datetime.now(timezone.utc).isoformat()
                    }
                else:
                    logger.warning(f"Groq API returned error status {response.status_code} with key index {groq_key_manager.current_index + 1}: {response.text}")
                    groq_key_manager.rotate_key()

            except Exception as e:
                logger.error(f"Error calling Groq API with key index {groq_key_manager.current_index + 1}: {e}")
                groq_key_manager.rotate_key()

        return cls._generate_fallback_explanation(alert_data, "All Groq API keys exhausted or rate-limited.")

    @staticmethod
    def _build_prompt(alert_data: Dict[str, Any], infra_context: Optional[Dict[str, Any]] = None) -> str:
        prompt_lines = [
            "Analyze the following infrastructure telemetry alert and explain the root cause:",
            f"- Infrastructure ID: {alert_data.get('infra_id', 'N/A')}",
            f"- Infrastructure Name: {alert_data.get('infra_name', 'N/A')}",
            f"- Category: {alert_data.get('category', 'N/A')}",
            f"- Severity Level: {alert_data.get('severity', 'N/A')}",
            f"- SDI Score (0-100): {alert_data.get('sdi_score', 'N/A')}",
            f"- Trigger Reason: {alert_data.get('trigger_reason', 'N/A')}",
            f"- Telemetry Snapshot: {json.dumps(alert_data.get('telemetry_snapshot', {}))}",
            f"- Location: {json.dumps(alert_data.get('location', {}))}"
        ]
        if infra_context:
            prompt_lines.append(f"- Regional/Geological Context: {json.dumps(infra_context)}")

        return "\n".join(prompt_lines)

    @staticmethod
    def _generate_fallback_explanation(alert_data: Dict[str, Any], error_reason: str) -> Dict[str, Any]:
        sdi = alert_data.get("sdi_score", 50.0)
        severity = alert_data.get("severity", "MEDIUM")
        
        return {
            "alert_id": alert_data.get("id") or alert_data.get("_id"),
            "root_cause_analysis": f"Alert triggered due to threshold breach: {alert_data.get('trigger_reason', 'Elevated SDI metrics')}. [Fallback Engine: {error_reason}]",
            "cascading_hazards": [
                "Structural displacement or slope instability under heavy dynamic load",
                "Potential line blockage or speed restriction requirement"
            ],
            "recommended_actions": [
                "Dispatch immediate manual engineering inspection team to site",
                "Continuous monitoring of telemetry strain and tilt sensors",
                "Issue precautionary speed restriction alert to traffic operations"
            ],
            "confidence_score": 0.75,
            "llm_key_used": "FALLBACK_RULES_ENGINE",
            "generated_at": datetime.now(timezone.utc).isoformat()
        }


# ---------------------------------------------------------------------------
# SDI Component Explainer  (synchronous, pure — no LLM)
# ---------------------------------------------------------------------------

# Human-readable explanation templates keyed by component name.
# {value} is substituted at runtime with the component's actual reading.
_EXPLANATION_TEMPLATES: Dict[str, str] = {
    "magnetic_field_bz": (
        "Southward Bz at {value} nT indicates strong solar wind\u2013magnetosphere coupling"
    ),
    "proton_flux": (
        "Elevated proton flux at {value} p/cc signals energetic particle radiation"
    ),
    "alpha_proton_ratio": (
        "Elevated He/H ratio of {value} suggests solar wind composition anomaly"
    ),
}


def explain_alert(event: dict) -> dict:
    """
    Produce a rule-based explanation of the dominant SDI anomaly driver.
    """
    components = event.get("components") or {}
    
    solar_wind = components.get("solar_wind") or {}
    sw_speed = solar_wind.get("speed") or {}
    sw_density = solar_wind.get("density") or {}
    apr = components.get("alpha_proton_ratio") or {}
    
    geomagnetic = components.get("geomagnetic") or {}
    kp = geomagnetic.get("kp")
    ap = geomagnetic.get("ap")
    activity_level = geomagnetic.get("activity_level", "")
    
    candidates = {}
    
    if sw_speed.get("z_score") is not None:
        candidates["solar_wind_speed"] = {"z_score": sw_speed["z_score"], "value": sw_speed.get("value")}
    if sw_density.get("z_score") is not None:
        candidates["solar_wind_density"] = {"z_score": sw_density["z_score"], "value": sw_density.get("value")}
    if apr.get("z_score") is not None:
        candidates["alpha_proton_ratio"] = {"z_score": apr["z_score"], "value": apr.get("value")}
    if kp is not None:
        candidates["geomagnetic_kp"] = {"z_score": kp / 10.0, "kp": kp, "activity_level": activity_level}
        
    total_z = sum(abs(v["z_score"]) for v in candidates.values())
    contributions = []
    for k, v in candidates.items():
        pct = round((abs(v["z_score"]) / total_z) * 100) if total_z > 0 else 0
        if pct > 0 or total_z == 0:
            contributions.append({"parameter": k, "contribution_pct": pct})
            
    if total_z == 0 and candidates:
        n = len(candidates)
        for c in contributions:
            c["contribution_pct"] = round(100 / n)
            
    contributions.sort(key=lambda x: x["contribution_pct"], reverse=True)
    top_driver = contributions[0]["parameter"] if contributions else None
    
    drivers = event.get("drivers")
    if drivers and isinstance(drivers, list) and len(drivers) > 0:
        explanation = ", ".join(drivers)
    else:
        if top_driver == "solar_wind_speed":
            val = candidates[top_driver]["value"]
            z = candidates[top_driver]["z_score"]
            explanation = f"Solar wind speed at {val} km/s — {z}σ above baseline"
        elif top_driver == "solar_wind_density":
            val = candidates[top_driver]["value"]
            z = candidates[top_driver]["z_score"]
            explanation = f"Proton density at {val} /cc — {z}σ above baseline"
        elif top_driver == "geomagnetic_kp":
            kpv = candidates[top_driver]["kp"]
            act = candidates[top_driver]["activity_level"] or ""
            explanation = f"Kp index at {kpv} indicates {act.replace('_', ' ').title()}"
        elif top_driver == "alpha_proton_ratio":
            val = candidates[top_driver]["value"]
            explanation = f"Elevated He/H ratio of {val} suggests solar wind composition anomaly"
        else:
            explanation = "No valid component readings found."

    return {
        "top_driver": top_driver,
        "explanation": explanation,
        "drivers_list": drivers if isinstance(drivers, list) else [],
        "component_contributions": contributions,
        "geomagnetic_context": f"Kp={kp}, Ap={ap}, Activity={activity_level}"
    }
