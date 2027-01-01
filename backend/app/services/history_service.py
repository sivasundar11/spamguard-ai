"""Persistence and analytics queries backed by MongoDB."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from bson import ObjectId
from bson.errors import InvalidId
from pymongo import DESCENDING

from app.services.database import db_manager


def _serialize_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    ts = doc.get("timestamp")
    if isinstance(ts, datetime):
        ts_str = ts.astimezone(timezone.utc).isoformat()
    else:
        ts_str = str(ts or "")

    return {
        "id": str(doc["_id"]),
        "subject": doc.get("subject", "(No Subject)"),
        "content_preview": doc.get("content_preview", ""),
        "prediction": doc.get("prediction", "HAM"),
        "confidence": float(doc.get("confidence", 0.0)),
        "spam_probability": float(doc.get("spam_probability", 0.0)),
        "explanation": doc.get("explanation", ""),
        "source": doc.get("source", "single"),
        "timestamp": ts_str,
    }


def save_prediction_record(
    *,
    subject: str,
    content: str,
    prediction: str,
    confidence: float,
    spam_probability: float,
    explanation: str,
    source: str = "single",
    timestamp_iso: Optional[str] = None,
) -> str:
    col = db_manager.get_history_collection()
    ts = (
        datetime.fromisoformat(timestamp_iso)
        if timestamp_iso
        else datetime.now(timezone.utc)
    )
    doc = {
        "subject": subject.strip() or "(No Subject)",
        "content_preview": content.strip()[:220],
        "prediction": prediction,
        "confidence": float(confidence),
        "spam_probability": float(spam_probability),
        "explanation": explanation,
        "source": source,
        "timestamp": ts,
    }
    res = col.insert_one(doc)
    return str(res.inserted_id)


def save_bulk_records(records: List[Dict[str, Any]]) -> int:
    if not records:
        return 0
    col = db_manager.get_history_collection()
    now_dt = datetime.now(timezone.utc)
    docs = []
    for r in records:
        docs.append(
            {
                "subject": r.get("subject", "(No Subject)"),
                "content_preview": r.get("content_preview", "")[:220],
                "prediction": r["prediction"],
                "confidence": float(r["confidence"]),
                "spam_probability": float(r.get("spam_probability", 0.0)),
                "explanation": f"Classified in bulk CSV scan ({r['confidence']:.1f}% confidence).",
                "source": "bulk",
                "timestamp": now_dt,
            }
        )
    res = col.insert_many(docs)
    return len(res.inserted_ids)


def list_history(
    *,
    search: str = "",
    prediction_filter: str = "ALL",
    limit: int = 50,
    skip: int = 0,
) -> Dict[str, Any]:
    col = db_manager.get_history_collection()
    query: Dict[str, Any] = {}

    normalized_filter = prediction_filter.strip().upper()
    if normalized_filter in ("SPAM", "HAM"):
        query["prediction"] = normalized_filter

    cleaned_search = search.strip()
    if cleaned_search:
        escaped = re.escape(cleaned_search)
        query["$or"] = [
            {"subject": {"$regex": escaped, "$options": "i"}},
            {"content_preview": {"$regex": escaped, "$options": "i"}},
        ]

    total = col.count_documents(query)
    spam_count = col.count_documents({**query, "prediction": "SPAM"}) if normalized_filter != "HAM" else 0
    ham_count = col.count_documents({**query, "prediction": "HAM"}) if normalized_filter != "SPAM" else 0

    cursor = (
        col.find(query)
        .sort("timestamp", DESCENDING)
        .skip(max(0, skip))
        .limit(min(max(1, limit), 200))
    )
    items = [_serialize_doc(doc) for doc in cursor]
    return {
        "items": items,
        "total": int(total),
        "spam_count": int(spam_count),
        "ham_count": int(ham_count),
    }


def delete_history_record(record_id: str) -> bool:
    try:
        oid = ObjectId(record_id)
    except (InvalidId, TypeError):
        raise ValueError("Invalid record ID format.")

    col = db_manager.get_history_collection()
    res = col.delete_one({"_id": oid})
    return res.deleted_count > 0


def clear_all_history() -> int:
    col = db_manager.get_history_collection()
    res = col.delete_many({})
    return int(res.deleted_count)


def get_analytics_summary(model_metrics: Dict[str, Any]) -> Dict[str, Any]:
    col = db_manager.get_history_collection()

    total_emails = col.count_documents({})
    spam_count = col.count_documents({"prediction": "SPAM"})
    ham_count = col.count_documents({"prediction": "HAM"})

    spam_pct = round((spam_count / total_emails) * 100.0, 2) if total_emails > 0 else 0.0
    ham_pct = round((ham_count / total_emails) * 100.0, 2) if total_emails > 0 else 0.0

    avg_pipeline = [{"$group": {"_id": None, "avg_conf": {"$avg": "$confidence"}}}]
    avg_res = list(col.aggregate(avg_pipeline))
    avg_confidence = (
        round(float(avg_res[0]["avg_conf"]), 2)
        if avg_res and avg_res[0].get("avg_conf") is not None
        else 0.0
    )

    daily_pipeline = [
        {
            "$group": {
                "_id": {
                    "$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp"}
                },
                "spam": {
                    "$sum": {"$cond": [{"$eq": ["$prediction", "SPAM"]}, 1, 0]}
                },
                "ham": {
                    "$sum": {"$cond": [{"$eq": ["$prediction", "HAM"]}, 1, 0]}
                },
                "total": {"$sum": 1},
            }
        },
        {"$sort": {"_id": 1}},
        {"$limit": 30},
    ]
    daily_rows = list(col.aggregate(daily_pipeline))
    daily_counts = [
        {
            "date": row["_id"],
            "spam": int(row["spam"]),
            "ham": int(row["ham"]),
            "total": int(row["total"]),
        }
        for row in daily_rows
        if row.get("_id")
    ]

    recent_cursor = col.find({}).sort("timestamp", DESCENDING).limit(6)
    recent_emails = [_serialize_doc(doc) for doc in recent_cursor]

    return {
        "total_emails": int(total_emails),
        "spam_count": int(spam_count),
        "ham_count": int(ham_count),
        "spam_percentage": spam_pct,
        "ham_percentage": ham_pct,
        "average_confidence": avg_confidence,
        "distribution": [
            {"name": "SPAM", "value": int(spam_count)},
            {"name": "HAM", "value": int(ham_count)},
        ],
        "daily_counts": daily_counts,
        "recent_emails": recent_emails,
        "model_performance": model_metrics,
    }
