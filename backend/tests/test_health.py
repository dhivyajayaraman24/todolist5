"""Preview contract endpoint tests."""

import json
from pathlib import Path
from unittest import TestCase

from fastapi.testclient import TestClient

from api.main import app

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
TEST_CASE = TestCase()


def test_health_endpoint_reports_ok() -> None:
    """Health returns the BuildIQ preview contract payload."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-002
    # AC-002: verifies the health contract is reachable before packaging.
    client = TestClient(app)

    response = client.get("/api/health")

    TEST_CASE.assertEqual(response.status_code, 200)
    TEST_CASE.assertEqual(response.json(), {"status": "ok"})


def test_preview_manifest_declares_fastapi_and_react_processes() -> None:
    """Manifest declares both BuildIQ preview processes."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-002
    # AC-002: verifies FastAPI and React process registration.
    manifest_path = REPOSITORY_ROOT / "buildiq.preview.json"

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    TEST_CASE.assertEqual(
        manifest,
        {
            "version": 1,
            "processes": [
                {
                    "type": "fastapi",
                    "workdir": "backend",
                    "entrypoint": "api.main:app",
                    "healthPath": "/api/health",
                },
                {
                    "type": "react",
                    "workdir": "frontend",
                },
            ],
            "seed": {
                "enabled": True,
                "command": "python -m api.seed_demo_tasks",
                "workdir": "backend",
                "showLoginCredentials": False,
            },
        },
    )
