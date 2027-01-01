"""Analytics API route backed by MongoDB aggregations and model metrics."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.models.schemas import AnalyticsResponse
from app.services.history_service import get_analytics_summary
from ml.predict import classifier_service

router = APIRouter(prefix="/api", tags=["Analytics"])


@router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics() -> AnalyticsResponse:
    try:
        model_info = classifier_service.get_model_info()
        model_metrics = model_info.get("metrics", {})
    except FileNotFoundError:
        model_metrics = {}

    try:
        summary = get_analytics_summary(model_metrics=model_metrics)
        return AnalyticsResponse(**summary)
    except ConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable.",
        )
