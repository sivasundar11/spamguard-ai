"""Input sanitization and CSV validation utilities."""

from __future__ import annotations

import csv
import io
from typing import List, Tuple

from fastapi import HTTPException, UploadFile, status

ALLOWED_CSV_CONTENT_TYPES = {
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "text/plain",
    "application/octet-stream",
}

CONTENT_COLUMN_ALIASES = (
    "content",
    "message",
    "body",
    "text",
    "email",
    "email_content",
    "email_body",
)
SUBJECT_COLUMN_ALIASES = ("subject", "title", "email_subject")


def sanitize_untrusted_text(value: str, max_len: int) -> str:
    """Strip null bytes and trim untrusted email text safely without executing."""
    cleaned = value.replace("\x00", "").strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len]
    return cleaned


def neutralize_csv_cell(value: str) -> str:
    """Prevent CSV formula injection when exporting untrusted text back to CSV."""
    if value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


async def parse_and_validate_csv(
    upload: UploadFile,
    *,
    max_size_mb: int = 5,
    max_rows: int = 2000,
    max_email_length: int = 50000,
    max_subject_length: int = 500,
) -> List[Tuple[str, str]]:
    """Validate uploaded CSV file type, size, encoding, headers, and extract rows."""
    filename = (upload.filename or "").strip()
    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only .csv files are accepted.",
        )

    if upload.content_type and upload.content_type.lower() not in ALLOWED_CSV_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file MIME type. Please upload a valid CSV file.",
        )

    max_bytes = max_size_mb * 1024 * 1024
    raw_bytes = await upload.read(max_bytes + 1)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"CSV file exceeds the maximum allowed size of {max_size_mb} MB.",
        )

    # Reject binary payloads containing null bytes
    if b"\x00" in raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid CSV file: binary or corrupted content detected.",
        )

    try:
        decoded = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file must be UTF-8 encoded text.",
        )

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file is missing a header row.",
        )

    normalized_headers = {
        (h or "").strip().lower(): h for h in reader.fieldnames if h is not None
    }

    content_col = next(
        (normalized_headers[alias] for alias in CONTENT_COLUMN_ALIASES if alias in normalized_headers),
        None,
    )
    if not content_col:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "CSV header must include a message text column such as "
                "'content', 'message', 'body', 'text', or 'email'."
            ),
        )

    subject_col = next(
        (normalized_headers[alias] for alias in SUBJECT_COLUMN_ALIASES if alias in normalized_headers),
        None,
    )

    items: List[Tuple[str, str]] = []
    for row in reader:
        if len(items) >= max_rows:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"CSV exceeds maximum supported batch size of {max_rows} rows.",
            )
        raw_content = row.get(content_col)
        raw_subject = row.get(subject_col) if subject_col else ""

        content = sanitize_untrusted_text(str(raw_content or ""), max_email_length)
        subject = sanitize_untrusted_text(str(raw_subject or ""), max_subject_length)
        if not content and not subject:
            continue
        if not content:
            content = subject
        items.append((subject, content))

    if not items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV contains no valid non-empty email rows to classify.",
        )

    return items
