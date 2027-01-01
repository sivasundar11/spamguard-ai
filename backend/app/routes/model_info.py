"""Model information and health check API routes."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, HTTPException, status

from app.models.schemas import HealthResponse
from app.services.database import db_manager
from ml.predict import classifier_service

router = APIRouter(prefix="/api", tags=["System & Model"])


@router.get("/model-info")
def get_model_info() -> Dict[str, Any]:
    try:
        return classifier_service.get_model_info()
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Model evaluation metadata is not available yet. Please train the model first.",
        )


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    model_ok = classifier_service.is_loaded()
    db_ok = db_manager.ping()
    overall = "healthy" if (model_ok and db_ok) else "degraded"
    return HealthResponse(
        status=overall,
        service="SpamGuard AI Backend",
        model_loaded=model_ok,
        database_connected=db_ok,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
