from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert "groq_configured" in data


def test_analyze_message():
    res = client.post(
        "/api/analyze",
        json={
            "kind": "message",
            "text": "URGENT: Click here to claim your lottery prize of $10,000!",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["score"] > 0
    assert len(data["findings"]) > 0


def test_analyze_url():
    res = client.post(
        "/api/analyze",
        json={
            "kind": "url",
            "text": "http://192.168.1.1/login",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["score"] > 0
