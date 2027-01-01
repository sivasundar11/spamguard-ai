"""Pydantic request and response schemas for SpamGuard AI API."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class TokenSignal(BaseModel):
    token: str
    impact: float


class PredictionSignals(BaseModel):
    spam_tokens: List[TokenSignal] = Field(default_factory=list)
    ham_tokens: List[TokenSignal] = Field(default_factory=list)
    surface_observations: List[str] = Field(default_factory=list)
    recognized_tokens: int = 0


class PredictRequest(BaseModel):
    subject: str = Field(default="", max_length=500)
    content: str = Field(..., min_length=1, max_length=50000)
    save_to_history: bool = True

    @field_validator("subject", mode="before")
    @classmethod
    def clean_subject(cls, v: Any) -> str:
        if v is None:
            return ""
        text = str(v).replace("\x00", "").strip()
        if len(text) > 500:
            raise ValueError("Subject must not exceed 500 characters.")
        return text

    @field_validator("content", mode="before")
    @classmethod
    def validate_content(cls, v: Any) -> str:
        if v is None:
            raise ValueError("Email content is required and cannot be empty.")
        text = str(v).replace("\x00", "").strip()
        if not text:
            raise ValueError("Email content cannot be empty or whitespace only.")
        if len(text) > 50000:
            raise ValueError("Email content must not exceed 50,000 characters.")
        return text


class PredictResponse(BaseModel):
    id: Optional[str] = None
    subject: str
    prediction: Literal["SPAM", "HAM"]
    confidence: float
    spam_probability: float
    ham_probability: float
    timestamp: str
    explanation: str
    signals: PredictionSignals


class BulkRowResult(BaseModel):
    row_number: int
    subject: str
    content_preview: str
    prediction: Literal["SPAM", "HAM"]
    confidence: float
    spam_probability: float
    timestamp: str


class BulkPredictResponse(BaseModel):
    total_processed: int
    spam_count: int
    ham_count: int
    spam_percentage: float
    saved_to_history: bool
    results: List[BulkRowResult]


class HistoryItem(BaseModel):
    id: str
    subject: str
    content_preview: str
    prediction: Literal["SPAM", "HAM"]
    confidence: float
    spam_probability: float
    explanation: str
    source: str
    timestamp: str


class HistoryResponse(BaseModel):
    items: List[HistoryItem]
    total: int
    spam_count: int
    ham_count: int


class DeleteHistoryResponse(BaseModel):
    deleted: bool
    id: str
    message: str


class DailyStat(BaseModel):
    date: str
    spam: int
    ham: int
    total: int


class DistributionItem(BaseModel):
    name: Literal["SPAM", "HAM"]
    value: int


class AnalyticsResponse(BaseModel):
    total_emails: int
    spam_count: int
    ham_count: int
    spam_percentage: float
    ham_percentage: float
    average_confidence: float
    distribution: List[DistributionItem]
    daily_counts: List[DailyStat]
    recent_emails: List[HistoryItem]
    model_performance: Dict[str, Any]


class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded"]
    service: str
    model_loaded: bool
    database_connected: bool
    timestamp: str
