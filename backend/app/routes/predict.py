"""Prediction API routes for single-email and bulk CSV classification."""

from __future__ import annotations

import logging

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.config import get_settings
from app.models.schemas import BulkPredictResponse, PredictRequest, PredictResponse
from app.services.history_service import save_bulk_records, save_prediction_record
from app.utils.validators import parse_and_validate_csv, sanitize_untrusted_text
from ml.predict import classifier_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Prediction"])


@router.post("/predict", response_model=PredictResponse)
def predict_email(payload: PredictRequest) -> PredictResponse:
    settings = get_settings()
    subject = sanitize_untrusted_text(payload.subject, settings.max_subject_length)
    content = sanitize_untrusted_text(payload.content, settings.max_email_length)

    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Email content cannot be empty.",
        )

    try:
        result = classifier_service.predict_single(subject=subject, content=content)
    except FileNotFoundError as exc:
        logger.error("Model artifact missing: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ML classification model is not trained or loaded yet.",
        )
    except Exception as exc:
        logger.exception("Prediction failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to classify email message.",
        )

    record_id = None
    if payload.save_to_history:
        try:
            record_id = save_prediction_record(
                subject=result["subject"],
                content=content,
                prediction=result["prediction"],
                confidence=result["confidence"],
                spam_probability=result["spam_probability"],
                explanation=result["explanation"],
                source="single",
                timestamp_iso=result["timestamp"],
            )
        except ConnectionError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable. Prediction could not be saved.",
            )

    return PredictResponse(id=record_id, **result)


@router.post("/bulk-predict", response_model=BulkPredictResponse)
async def bulk_predict_emails(
    file: UploadFile = File(...),
    save_to_history: bool = Form(True),
) -> BulkPredictResponse:
    settings = get_settings()
    items = await parse_and_validate_csv(
        file,
        max_size_mb=settings.max_csv_size_mb,
        max_rows=settings.max_bulk_rows,
        max_email_length=settings.max_email_length,
        max_subject_length=settings.max_subject_length,
    )

    try:
        results = classifier_service.predict_batch(items)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ML classification model is not trained or loaded yet.",
        )
    except Exception as exc:
        logger.exception("Bulk prediction failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process bulk email CSV.",
        )

    saved_flag = False
    if save_to_history and results:
        try:
            save_bulk_records(results)
            saved_flag = True
        except ConnectionError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable. Bulk results could not be persisted.",
            )

    total = len(results)
    spam_count = sum(1 for r in results if r["prediction"] == "SPAM")
    ham_count = total - spam_count
    spam_pct = round((spam_count / total) * 100.0, 2) if total > 0 else 0.0

    return BulkPredictResponse(
        total_processed=total,
        spam_count=spam_count,
        ham_count=ham_count,
        spam_percentage=spam_pct,
        saved_to_history=saved_flag,
        results=results,
    )
