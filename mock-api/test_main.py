"""Automated tests for the mock API. CI runs these on every pull request."""
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def future(hours):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_five_regions():
    regions = client.get("/api/regions").json()
    assert len(regions) == 5
    assert {"id", "name", "eu"} <= regions[0].keys()


def test_forecast_covers_48_hours():
    points = client.get("/api/forecasts?region=europe-north1").json()
    assert len(points) == 48
    assert all(p["intensity"] > 0 for p in points)


def test_unknown_region_is_404():
    assert client.get("/api/forecasts?region=mars-1").status_code == 404


def test_create_job_returns_a_decision():
    body = {"name": "ci-test", "cpu_cores": 2, "memory_gb": 4,
            "duration_hours": 2, "deadline": future(12), "policy": "all"}
    res = client.post("/api/jobs", json=body)
    assert res.status_code == 201
    d = res.json()["decision"]
    assert d["estimated_emissions_g"] <= d["baseline_emissions_g"]
    end = datetime.fromisoformat(d["end_time"].replace("Z", "+00:00"))
    assert end <= datetime.fromisoformat(body["deadline"])


def test_eu_only_policy_never_picks_non_eu_region():
    body = {"name": "gdpr", "cpu_cores": 1, "memory_gb": 1,
            "duration_hours": 1, "deadline": future(24), "policy": "eu_only"}
    d = client.post("/api/jobs", json=body).json()["decision"]
    assert d["region"] not in ("europe-west2", "us-central1")


def test_deadline_too_soon_is_rejected():
    body = {"name": "late", "cpu_cores": 1, "memory_gb": 1,
            "duration_hours": 5, "deadline": future(2), "policy": "all"}
    assert client.post("/api/jobs", json=body).status_code == 422


def test_invalid_input_is_rejected():
    body = {"name": "", "cpu_cores": 0, "memory_gb": 1,
            "duration_hours": 1, "deadline": future(5)}
    assert client.post("/api/jobs", json=body).status_code == 422


def test_stats_add_up():
    s = client.get("/api/stats").json()
    assert s["total_jobs"] == len(client.get("/api/jobs").json())
    diff = s["total_baseline_g"] - s["total_emissions_g"]
    assert abs(diff - s["total_co2_saved_g"]) <= 0.02  # allow for rounding


def test_metrics_endpoint_for_prometheus():
    client.get("/api/health")
    text = client.get("/metrics").text
    assert "http_requests_total" in text
    assert "http_request_duration_seconds_bucket" in text
