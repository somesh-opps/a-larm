import os
import logging
from typing import Optional
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.server_api import ServerApi

# Configure logger
logger = logging.getLogger("spaceweather.db")
logger.setLevel(logging.INFO)

# Load environment variables
load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI")
DB_NAME = os.getenv("MONGODB_DB_NAME", "spaceweather")

class Database:
    client: Optional[AsyncIOMotorClient] = None
    db = None

db_manager = Database()

async def init_db():
    """Initialize Async MongoDB Atlas connection and ensure collections exist."""
    if not MONGODB_URI:
        raise ValueError("MONGODB_CONNECTION_STRING is missing in environment variables.")

    try:
        db_manager.client = AsyncIOMotorClient(
            MONGODB_URI,
            server_api=ServerApi('1'),
            serverSelectionTimeoutMS=5000
        )
        db_manager.db = db_manager.client[DB_NAME]
        
        # Ping the database to verify connection
        await db_manager.client.admin.command('ping')
        logger.info(f"Successfully connected to MongoDB Atlas database: {DB_NAME}")

        # Ensure target collections exist (telemetry, alerts, risk_snapshots)
        existing_collections = await db_manager.db.list_collection_names()
        target_collections = ["telemetry", "alerts", "risk_snapshots"]
        for col_name in target_collections:
            if col_name not in existing_collections:
                await db_manager.db.create_collection(col_name)
                logger.info(f"Created collection '{col_name}' in database '{DB_NAME}'")

    except Exception as e:
        logger.error(f"Failed to connect or setup MongoDB Atlas database '{DB_NAME}': {e}")
        raise e

async def close_db():
    """Close MongoDB connection gracefully."""
    if db_manager.client:
        db_manager.client.close()
        logger.info("MongoDB Atlas connection closed.")

def get_database():
    """Return active database instance."""
    if db_manager.db is None:
        raise RuntimeError("Database is not initialized. Call init_db() first.")
    return db_manager.db

def get_telemetry_collection():
    return get_database()["telemetry"]

def get_alerts_collection():
    return get_database()["alerts"]

def get_risk_collection():
    return get_database()["risk_snapshots"]
