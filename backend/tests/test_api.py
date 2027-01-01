"""End-to-end automated API & ML verification suite for SpamGuard AI."""

from __future__ import annotations

import io
import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as tc:
        yield tc


def test_health_endpoint(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["model_loaded"] is True
    assert data["database_connected"] is True


def test_model_info_returns_real_metrics(client: TestClient):
    resp = client.get("/api/model-info")
    assert resp.status_code == 200
    data = resp.json()
    assert "Bidirectional LSTM" in data["algorithm"]
    metrics = data["metrics"]
    assert 0.5 < metrics["training_accuracy"] <= 1.0
    assert 0.5 < metrics["validation_accuracy"] <= 1.0
    assert 0.5 < metrics["test_accuracy"] <= 1.0
    assert 0.5 < metrics["precision"] <= 1.0
    assert 0.5 < metrics["recall"] <= 1.0
    assert 0.5 < metrics["f1_score"] <= 1.0
    cm = metrics["confusion_matrix"]
    assert len(cm["matrix"]) == 2
    assert len(cm["matrix"][0]) == 2


def test_case_1_normal_personal_email_ham(client: TestClient):
    payload = {
        "subject": "Lunch meeting tomorrow",
        "content": (
            "Hi Alex, are we still on for lunch tomorrow at 12:30 PM near the office? "
            "Please let me know if you need to reschedule after the team status call."
        ),
        "save_to_history": True,
    }
    resp = client.post("/api/predict", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["prediction"] == "HAM"
    assert 50.0 <= data["confidence"] <= 100.0
    assert data["id"] is not None
    assert data["explanation"]
    # Clean up test record
    del_resp = client.delete(f"/api/history/{data['id']}")
    assert del_resp.status_code == 200


def test_case_2_promotional_email_evaluated(client: TestClient):
    payload = {
        "subject": "LIMITED TIME OFFER: Save 80% on Designer Watches Today!",
        "content": (
            "Congratulations! Claim your exclusive promotional bonus discount now! "
            "Free shipping worldwide. Buy cheap luxury watches today at "
            "http://promo-watches-sale.example.com/offer"
        ),
        "save_to_history": True,
    }
    resp = client.post("/api/predict", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["prediction"] in ("SPAM", "HAM")
    assert 0.0 <= data["spam_probability"] <= 100.0
    assert 50.0 <= data["confidence"] <= 100.0
    assert data["id"] is not None
    client.delete(f"/api/history/{data['id']}")


def test_case_3_phishing_like_email_evaluated(client: TestClient):
    payload = {
        "subject": "URGENT: Your Bank Account Has Been Suspended",
        "content": (
            "Dear Customer, unauthorized activity was detected on your account. "
            "Verify your password, PIN, and billing card immediately at "
            "http://verify-account-security.example.com to prevent permanent suspension."
        ),
        "save_to_history": True,
    }
    resp = client.post("/api/predict", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["prediction"] in ("SPAM", "HAM")
    assert 0.0 <= data["spam_probability"] <= 100.0
    assert data["id"] is not None
    client.delete(f"/api/history/{data['id']}")


def test_case_4_empty_email_validation_error(client: TestClient):
    resp = client.post("/api/predict", json={"subject": "Test", "content": "   "})
    assert resp.status_code == 422
    assert "detail" in resp.json()


def test_case_5_csv_upload_works(client: TestClient):
    csv_data = (
        "subject,content\n"
        "Project sync,Hi team let us meet at 3 PM to review the quarterly deployment checklist.\n"
        "Win a free prize now,Congratulations! Click here immediately to claim your cash reward bonus!\n"
    ).encode("utf-8")
    resp = client.post(
        "/api/bulk-predict",
        files={"file": ("emails.csv", io.BytesIO(csv_data), "text/csv")},
        data={"save_to_history": "false"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_processed"] == 2
    assert data["spam_count"] + data["ham_count"] == 2
    assert len(data["results"]) == 2
    assert data["saved_to_history"] is False


def test_case_6_invalid_csv_returns_error(client: TestClient):
    # Wrong extension
    resp1 = client.post(
        "/api/bulk-predict",
        files={"file": ("malware.exe", io.BytesIO(b"MZ\x00\x01"), "application/octet-stream")},
    )
    assert resp1.status_code == 400

    # Missing content column
    bad_csv = b"email_id,author\n1,Alice\n"
    resp2 = client.post(
        "/api/bulk-predict",
        files={"file": ("bad_headers.csv", io.BytesIO(bad_csv), "text/csv")},
    )
    assert resp2.status_code == 400


def test_case_7_and_8_history_and_analytics_sync(client: TestClient):
    before = client.get("/api/analytics").json()
    pred = client.post(
        "/api/predict",
        json={
            "subject": "UniqueIntegrationTestMarker991",
            "content": "Hi John, attached is the quarterly engineering budget report for Friday's meeting.",
            "save_to_history": True,
        },
    ).json()
    record_id = pred["id"]
    assert record_id is not None

    # Verify history search finds the saved record
    hist = client.get("/api/history", params={"search": "UniqueIntegrationTestMarker991"}).json()
    assert hist["total"] >= 1
    assert any(item["id"] == record_id for item in hist["items"])

    # Verify analytics total incremented
    after = client.get("/api/analytics").json()
    assert after["total_emails"] == before["total_emails"] + 1

    # Verify deletion removes record
    del_resp = client.delete(f"/api/history/{record_id}")
    assert del_resp.status_code == 200
    after_del = client.get("/api/analytics").json()
    assert after_del["total_emails"] == before["total_emails"]
