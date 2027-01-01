"""MongoDB connection manager for SpamGuard AI."""

from __future__ import annotations

import logging
from typing import Optional

from pymongo import DESCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.config import get_settings

logger = logging.getLogger(__name__)


class DatabaseManager:
    """Manages the MongoDB client lifecycle and collection indexes."""

    def __init__(self) -> None:
        self.client: Optional[MongoClient] = None
        self.db: Optional[Database] = None

    def connect(self) -> None:
        settings = get_settings()
        try:
            self.client = MongoClient(
                settings.mongo_uri,
                serverSelectionTimeoutMS=3000,
                connectTimeoutMS=3000,
            )
            self.client.admin.command("ping")
            self.db = self.client[settings.mongo_db_name]
            self._ensure_indexes()
            logger.info("Connected to MongoDB database '%s'", settings.mongo_db_name)
        except PyMongoError as exc:
            logger.warning("MongoDB unavailable during startup: %s", exc)
            self.db = None

    def _ensure_indexes(self) -> None:
        if self.db is None:
            return
        history_col = self.db["email_history"]
        history_col.create_index([("timestamp", DESCENDING)])
        history_col.create_index("prediction")

    def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None

    def ping(self) -> bool:
        try:
            if self.client is None:
                self.connect()
            if self.client is None:
                return False
            self.client.admin.command("ping")
            if self.db is None:
                settings = get_settings()
                self.db = self.client[settings.mongo_db_name]
                self._ensure_indexes()
            return True
        except PyMongoError:
            return False

    def get_history_collection(self) -> Collection:
        if self.db is None:
            self.connect()
        if self.db is None:
            raise ConnectionError("Database connection is unavailable.")
        return self.db["email_history"]


db_manager = DatabaseManager()
