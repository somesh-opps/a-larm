import asyncio
import os
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.server_api import ServerApi

# ---------------------------------------------------------------------------
# Environment & Logging
# ---------------------------------------------------------------------------
load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("spaceweather.main")

MONGODB_URI: str | None = os.getenv("MONGODB_URI")
DB_NAME = "spaceweather"

# Import the shared db_manager so routes using get_telemetry_collection() etc.
# all resolve to the same Motor client initialised in the lifespan below.
try:
    from backend.db import db_manager
except ImportError:
    from db import db_manager

try:
    from backend.services import feeder
except ImportError:
    from services import feeder


# ---------------------------------------------------------------------------
# Lifespan: connect → serve → disconnect
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    if not MONGODB_URI:
        raise ValueError(
            "MONGODB_URI is missing. Add it to your .env file."
        )

    logger.info("Connecting to MongoDB Atlas …")
    client = AsyncIOMotorClient(
        MONGODB_URI,
        server_api=ServerApi("1"),
        serverSelectionTimeoutMS=5000,
    )

    # Verify connection
    await client.admin.command("ping")
    logger.info(f"Connected to MongoDB Atlas — database: '{DB_NAME}'")

    # Share the client with db.py so all routes using get_telemetry_collection()
    # etc. resolve to this same connection.
    db_manager.client = client
    db_manager.db = client[DB_NAME]

    # Ensure core collections exist
    db = client[DB_NAME]
    existing = await db.list_collection_names()
    for col in ("telemetry", "alerts", "risk_snapshots"):
        if col not in existing:
            await db.create_collection(col)
            logger.info(f"Created collection '{col}'")

    # Create index on telemetry.timestamp (idempotent — safe on every restart)
    await db["telemetry"].create_index("timestamp", name="idx_telemetry_timestamp")
    logger.info("Ensured index 'idx_telemetry_timestamp' on telemetry.timestamp")

    # Start the background feeder — reads solar_events.json in a loop
    feeder_task = asyncio.create_task(feeder.run(), name="solar-feeder")
    logger.info("Solar feeder task started (solar_events.json → MongoDB loop)")

    yield  # application runs here

    # Gracefully cancel the feeder on shutdown
    feeder_task.cancel()
    try:
        await feeder_task
    except asyncio.CancelledError:
        pass
    logger.info("Solar feeder task stopped.")

    logger.info("Closing MongoDB Atlas connection …")
    client.close()
    db_manager.client = None
    db_manager.db = None


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(
    title="A-LARM Space-Weather API",
    description=(
        "FastAPI backend for A-LARM — Infrastructure Risk Mapping, "
        "SDI Telemetry Ingestion, Multi-Tier Alert Escalation & Groq AI Explainer."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow all origins, methods, and headers
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
try:
    from backend.routes.telemetry import router as telemetry_router
    from backend.routes.alerts import router as alerts_router, intelligence_router
    from backend.routes.risk import router as risk_router
    from backend.routes.dashboard import router as dashboard_router
except ImportError:
    from routes.telemetry import router as telemetry_router
    from routes.alerts import router as alerts_router, intelligence_router
    from routes.risk import router as risk_router
    from routes.dashboard import router as dashboard_router

app.include_router(telemetry_router)
app.include_router(alerts_router)
app.include_router(risk_router)
app.include_router(intelligence_router)
app.include_router(dashboard_router)


# ---------------------------------------------------------------------------
# Core endpoints
# ---------------------------------------------------------------------------
@app.get("/", tags=["Health"])
async def root():
    """Service discovery root."""
    return {
        "service": "A-LARM Space-Weather API",
        "status": "online",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "documentation": "/docs",
    }


@app.get("/health", tags=["Health"])
async def health_check():
    """Liveness probe — returns status and current UTC timestamp."""
    return {
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ---------------------------------------------------------------------------
# Entry-point (optional — prefer CLI invocation)
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
