"""Email classification history API routes."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status

from app.models.schemas import DeleteHistoryResponse, HistoryResponse
from app.services.history_service import (
    clear_all_history,
    delete_history_record,
    list_history,
)

router = APIRouter(prefix="/api", tags=["History"])


@router.get("/history", response_model=HistoryResponse)
def get_history(
    search: str = Query(default="", max_length=200),
    filter: str = Query(default="ALL"),
    limit: int = Query(default=50, ge=1, le=200),
    skip: int = Query(default=0, ge=0),
) -> HistoryResponse:
    try:
        data = list_history(
            search=search,
            prediction_filter=filter,
            limit=limit,
            skip=skip,
        )
        return HistoryResponse(**data)
    except ConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable.",
        )


@router.delete("/history/{record_id}", response_model=DeleteHistoryResponse)
def delete_history(record_id: str) -> DeleteHistoryResponse:
    try:
        deleted = delete_history_record(record_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    except ConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable.",
        )

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="History record not found.",
        )

    return DeleteHistoryResponse(
        deleted=True,
        id=record_id,
        message="History record deleted successfully.",
    )


@router.delete("/history")
def purge_history(confirm: bool = Query(default=False)) -> dict:
    if not confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Confirmation query parameter '?confirm=true' is required.",
        )
    try:
        deleted_count = clear_all_history()
        return {"deleted_count": deleted_count, "message": "Classification history cleared."}
    except ConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable.",
        )
