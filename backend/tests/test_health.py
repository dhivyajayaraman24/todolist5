"""Health endpoint tests."""

from fastapi.testclient import TestClient

from api.main import app


def test_health_endpoint_reports_ok() -> None:
    """The generated backend exposes the preview health endpoint."""
    client = TestClient(app)

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
