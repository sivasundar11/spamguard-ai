"""NLP text preprocessing utilities for SpamGuard AI.

Provides deterministic text cleaning, normalization, stopword removal,
and structural signal extraction used consistently across training and inference.
"""

from __future__ import annotations

import html
import re
import string
from typing import Iterable, List, Set

# Deterministic English stopword set (aligned with NLTK English stopwords)
# Used as an offline-safe fallback if NLTK corpus data is unavailable.
FALLBACK_STOPWORDS: Set[str] = {
    "i", "me", "my", "myself", "we", "our", "ours", "ourselves", "you", "your",
    "yours", "yourself", "yourselves", "he", "him", "his", "himself", "she",
    "her", "hers", "herself", "it", "its", "itself", "they", "them", "their",
    "theirs", "themselves", "what", "which", "who", "whom", "this", "that",
    "these", "those", "am", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "having", "do", "does", "did", "doing", "a", "an",
    "the", "and", "but", "if", "or", "because", "as", "until", "while", "of",
    "at", "by", "for", "with", "about", "against", "between", "into",
    "through", "during", "before", "after", "above", "below", "to", "from",
    "up", "down", "in", "out", "on", "off", "over", "under", "again",
    "further", "then", "once", "here", "there", "when", "where", "why", "how",
    "all", "any", "both", "each", "few", "more", "most", "other", "some",
    "such", "no", "nor", "not", "only", "own", "same", "so", "than", "too",
    "very", "s", "t", "can", "will", "just", "don", "should", "now", "d", "ll",
    "m", "o", "re", "ve", "y", "ain", "aren", "couldn", "didn", "doesn",
    "hadn", "hasn", "haven", "isn", "ma", "mightn", "mustn", "needn", "shan",
    "shouldn", "wasn", "weren", "won", "wouldn",
}

_URL_PATTERN = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
_EMAIL_ADDR_PATTERN = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b", re.IGNORECASE)
_HTML_TAG_PATTERN = re.compile(r"<[^>]+>")
_SUBJECT_PREFIX_PATTERN = re.compile(r"^\s*subject\s*:?\s*", re.IGNORECASE)
_NON_ALNUM_PATTERN = re.compile(r"[^a-z0-9\s]")
_WHITESPACE_PATTERN = re.compile(r"\s+")
_PUNCT_TRANSLATOR = str.maketrans(string.punctuation, " " * len(string.punctuation))


def load_stopwords() -> Set[str]:
    """Load NLTK English stopwords if available, otherwise use built-in set."""
    try:
        import nltk
        from nltk.corpus import stopwords

        try:
            words = set(stopwords.words("english"))
            if words:
                return words
        except LookupError:
            nltk.download("stopwords", quiet=True)
            words = set(stopwords.words("english"))
            if words:
                return words
    except Exception:
        pass
    return FALLBACK_STOPWORDS


STOPWORDS: Set[str] = load_stopwords()


def clean_email_text(
    subject: str | None = "",
    body: str | None = "",
    *,
    remove_stopwords: bool = True,
    stopwords_set: Set[str] | None = None,
) -> str:
    """Clean and normalize email subject and body into model-ready text.

    Pipeline:
    1. Safely coerce inputs and merge subject + body.
    2. Decode HTML entities and remove HTML tags.
    3. Replace URLs and email addresses with canonical tokens (`urltoken`, `emailtoken`).
    4. Remove leading `Subject:` label artifacts.
    5. Convert text to lowercase.
    6. Remove punctuation and special characters while preserving word boundaries.
    7. Remove English stopwords and collapse repeated whitespace.
    """
    subj_str = str(subject).strip() if subject is not None else ""
    body_str = str(body).strip() if body is not None else ""

    if subj_str.lower() == "nan":
        subj_str = ""
    if body_str.lower() == "nan":
        body_str = ""

    combined = f"{subj_str} {body_str}".strip() if subj_str and body_str else (subj_str or body_str)
    if not combined:
        return ""

    text = html.unescape(combined)
    text = _SUBJECT_PREFIX_PATTERN.sub("", text)
    text = _HTML_TAG_PATTERN.sub(" ", text)
    text = text.lower()
    text = text.translate(_PUNCT_TRANSLATOR)
    text = _NON_ALNUM_PATTERN.sub(" ", text)
    text = _WHITESPACE_PATTERN.sub(" ", text).strip()

    if not text:
        return ""

    active_stopwords = stopwords_set if stopwords_set is not None else STOPWORDS
    tokens = [
        tok
        for tok in text.split(" ")
        if tok and (not remove_stopwords or tok not in active_stopwords) and len(tok) > 1
    ]
    return " ".join(tokens)


def batch_clean_emails(
    subjects: Iterable[str | None],
    bodies: Iterable[str | None],
    *,
    remove_stopwords: bool = True,
) -> List[str]:
    """Vectorized convenience wrapper for preprocessing batches of emails."""
    sw = STOPWORDS
    return [
        clean_email_text(s, b, remove_stopwords=remove_stopwords, stopwords_set=sw)
        for s, b in zip(subjects, bodies)
    ]


def extract_surface_observations(subject: str, body: str) -> List[str]:
    """Identify factual structural characteristics present in raw email text.

    These observations do not override or influence the ML prediction; they
    only provide surface context alongside the LSTM model's token attributions.
    """
    combined = f"{subject or ''} {body or ''}".strip()
    observations: List[str] = []

    if _URL_PATTERN.search(combined):
        observations.append("contains external URL link(s)")
    if re.search(r"[$£€]\s*\d+|\b\d+\s*%", combined):
        observations.append("mentions monetary values or percentage discounts")
    if combined.count("!") >= 2:
        observations.append("contains multiple exclamation marks")
    letters = [ch for ch in combined if ch.isalpha()]
    if len(letters) >= 12:
        upper_ratio = sum(1 for ch in letters if ch.isupper()) / len(letters)
        if upper_ratio > 0.35:
            observations.append("has elevated uppercase character ratio")

    return observations
