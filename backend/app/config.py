"""Application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_name: str = "SpamGuard AI"
    app_env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000

    mongo_uri: str = "mongodb://localhost:27017"
    mongo_db_name: str = "spamguard_ai"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    max_email_length: int = 50000
    max_subject_length: int = 500
    max_csv_size_mb: int = 5
    max_bulk_rows: int = 2000

    model_path: str = "ml/saved_model/spamguard_lstm.keras"
    tokenizer_path: str = "ml/tokenizer/tokenizer.json"
    model_metadata_path: str = "ml/saved_model/model_metadata.json"

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_model_path(self) -> Path:
        p = Path(self.model_path)
        return p if p.is_absolute() else BASE_DIR / p

    @property
    def resolved_tokenizer_path(self) -> Path:
        p = Path(self.tokenizer_path)
        return p if p.is_absolute() else BASE_DIR / p

    @property
    def resolved_metadata_path(self) -> Path:
        p = Path(self.model_metadata_path)
        return p if p.is_absolute() else BASE_DIR / p


@lru_cache
def get_settings() -> Settings:
    return Settings()
