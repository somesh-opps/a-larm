"""
services/intelligence.py
────────────────────────
Groq-powered LLM intelligence briefing generator for the A-LARM space weather
dashboard.

Key rotation strategy
─────────────────────
Reads GROQ_API_KEY_1 … GROQ_API_KEY_10 from the environment.  On every call
the module picks the *next* key in round-robin order (shared across the
process lifetime via a module-level index).  If a call fails with a
RateLimitError (HTTP 429) the handler immediately retries with the subsequent
key, cycling through all available keys before giving up.  Any other exception
(network error, auth failure, etc.) is caught at the outer level and triggers
the static fallback string — the dashboard must never crash.
"""

import logging
import os
from datetime import datetime, timezone
from threading import Lock

from groq import Groq, RateLimitError

logger = logging.getLogger(__name__)

# ── Key pool ─────────────────────────────────────────────────────────────────

def _load_key_pool() -> list[str]:
    """Collect all GROQ_API_KEY_N vars that are present and non-empty."""
    keys: list[str] = []
    for i in range(1, 11):
        key = os.environ.get(f"GROQ_API_KEY_{i}", "").strip()
        if key:
            keys.append(key)
    # Also accept a bare GROQ_API_KEY as last-resort fallback
    bare = os.environ.get("GROQ_API_KEY", "").strip()
    if bare and bare not in keys:
        keys.append(bare)
    return keys


_key_pool: list[str] = []   # populated lazily on first call
_key_index: int = 0         # round-robin cursor
_pool_lock = Lock()         # thread-safe rotation


def _next_key(exclude: set[str] | None = None) -> str | None:
    """
    Return the next API key from the pool, skipping any in *exclude*.
    Returns None if no usable key remains.
    """
    global _key_index, _key_pool

    with _pool_lock:
        if not _key_pool:
            _key_pool = _load_key_pool()

        if not _key_pool:
            return None

        total = len(_key_pool)
        for _ in range(total):
            key = _key_pool[_key_index % total]
            _key_index = (_key_index + 1) % total
            if exclude is None or key not in exclude:
                return key

    return None  # all keys exhausted / excluded


# ── Constants ─────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = (
    "You are a space weather intelligence analyst for Indian infrastructure operators. "
    "You receive solar wind event data from the Aditya-L1 spacecraft at L1 point and "
    "generate concise, actionable briefings. Be specific about Indian infrastructure — "
    "mention NAVIC, POSOCO, IndiGo/Air India polar routes, RISAT/Cartosat satellites, "
    "and northern power grids where relevant. Keep briefings under 100 words. "
    "Be direct and operational, not academic."
)

MODEL = "llama-3.3-70b-versatile"


# ── Public API ────────────────────────────────────────────────────────────────

async def generate_intelligence_briefing(event: dict) -> dict:
    """
    Generate an LLM-powered intelligence briefing for a space weather event.

    Parameters
    ----------
    event : dict
        Processed space weather event dict (sdi_score, alert_level, confidence,
        why, infrastructure_risks sub-keys).

    Returns
    -------
    dict  { "briefing": str, "model": str, "generated_at": str }
    """
    alert_level = event.get("alert_level", "UNKNOWN")
    sdi_score   = event.get("sdi_score", 0)

    if sdi_score < 30:
        return {
            "briefing": f"Normal space weather conditions. SDI score is {sdi_score:.1f}. No immediate threat to Indian critical infrastructure.",
            "model": "rule-based",
            "generated_at": datetime.now(timezone.utc).isoformat()
        }

    components = event.get('components') or {}
    solar_wind = components.get('solar_wind') or {}
    geomagnetic = components.get('geomagnetic') or {}
    event_summary = event.get('event_summary') or {}
    
    duration = event_summary.get('duration_minutes')
    sw_speed = (solar_wind.get('speed') or {}).get('value')
    sw_density = (solar_wind.get('density') or {}).get('value')
    kp = geomagnetic.get('kp')
    ap = geomagnetic.get('ap')
    activity_level = geomagnetic.get('activity_level')
    drivers = event.get('drivers') or []
    data_sources = event.get('data_sources') or []

    user_prompt = f"""
Space weather event detected by Aditya-L1 spacecraft:
- Event ID: {event.get('event_id')}
- SDI Score: {event.get('sdi_score')} / 100
- Severity: {event.get('severity')}
- Confidence: {event.get('confidence')}
- Duration: {duration} minutes
- Solar wind speed: {sw_speed} km/s
- Proton density: {sw_density} /cc
- Kp index: {kp}
- Ap index: {ap}
- Geomagnetic activity: {activity_level}
- Primary drivers: {', '.join(drivers)}
- Data sources: {', '.join(data_sources)}

Generate a concise operational briefing under 100 words for Indian infrastructure operators.
"""

    tried: set[str] = set()

    try:
        while True:
            key = _next_key(exclude=tried)
            if key is None:
                logger.warning("intelligence: all Groq API keys exhausted — using fallback")
                break

            tried.add(key)
            key_label = f"GROQ_API_KEY_{_key_pool.index(key) + 1}" if key in _key_pool else "key"

            try:
                client = Groq(api_key=key)
                completion = client.chat.completions.create(
                    model=MODEL,
                    messages=[
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user",   "content": user_prompt},
                    ],
                    max_tokens=200,
                )
                response_text = completion.choices[0].message.content.strip()
                logger.info("intelligence: briefing generated via %s", key_label)
                return {
                    "briefing":      response_text,
                    "model":         MODEL,
                    "generated_at":  datetime.utcnow().isoformat(),
                }

            except RateLimitError:
                logger.warning(
                    "intelligence: rate limit hit on %s — rotating to next key (%d/%d tried)",
                    key_label, len(tried), len(_key_pool),
                )
                continue  # try next key

    except Exception as exc:  # noqa: BLE001
        logger.error("intelligence: unexpected error — %s", exc)

    # ── Static fallback ───────────────────────────────────────────────────────
    return {
        "briefing": (
            f"Alert level {alert_level} detected. "
            f"SDI score {sdi_score}. "
            "Monitor infrastructure systems."
        ),
        "model":        "fallback",
        "generated_at": datetime.utcnow().isoformat(),
    }
