"""Unit tests for NLP preprocessing and security validation helpers."""

from __future__ import annotations

from app.utils.validators import neutralize_csv_cell, sanitize_untrusted_text
from ml.preprocessing import clean_email_text, extract_surface_observations


def test_clean_email_text_normalizes_and_strips_punctuation():
    cleaned = clean_email_text(
        subject="Subject: Urgent! Account Update?",
        body="<p>Hello! Click https://example.com/verify &amp; win $500.</p>",
    )
    assert "subject" not in cleaned.split()
    assert "<p>" not in cleaned
    assert "https" in cleaned
    assert "example" in cleaned
    assert "500" in cleaned
    assert cleaned == cleaned.lower()


def test_clean_email_text_handles_empty_and_none():
    assert clean_email_text(None, None) == ""
    assert clean_email_text("", "   ") == ""
    assert clean_email_text("nan", "nan") == ""


def test_surface_observations_flags_links_money_exclamations():
    obs = extract_surface_observations(
        "WIN NOW!!",
        "Visit http://example.com and save 90% or $500 TODAY!!!",
    )
    assert len(obs) >= 3


def test_sanitize_untrusted_text_strips_null_bytes_and_truncates():
    out = sanitize_untrusted_text("hello\x00world   ", max_len=8)
    assert "\x00" not in out
    assert len(out) <= 8


def test_neutralize_csv_cell_prevents_formula_injection():
    assert neutralize_csv_cell("=CMD|' /C calc'!A0").startswith("'")
    assert neutralize_csv_cell("+1+1").startswith("'")
    assert neutralize_csv_cell("-2+3").startswith("'")
    assert neutralize_csv_cell("@SUM(A1)").startswith("'")
    assert neutralize_csv_cell("Normal Subject") == "Normal Subject"
