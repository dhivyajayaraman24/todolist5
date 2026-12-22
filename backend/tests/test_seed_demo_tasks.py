"""BuildIQ-local browser fixture seed tests."""

import json
from pathlib import Path
from unittest import TestCase

import pytest
from httpx import ASGITransport, AsyncClient

from api import main, seed_demo_tasks

TEST_CASE = TestCase()


@pytest.fixture
def anyio_backend() -> str:
    """Run async integration tests on asyncio."""
    return "asyncio"


def test_seed_command_writes_snapshot_once(tmp_path: Path) -> None:
    """The seed command is deterministic and idempotent."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-003
    # AC-004: verifies the browser fixture records are created once.
    snapshot_path = tmp_path / ".buildiq" / "task-snapshot.json"

    first_write = seed_demo_tasks.write_snapshot(snapshot_path)
    first_content = snapshot_path.read_text(encoding="utf-8")
    first_payload = json.loads(first_content)
    second_write = seed_demo_tasks.write_snapshot(snapshot_path)
    second_content = snapshot_path.read_text(encoding="utf-8")

    TEST_CASE.assertTrue(first_write)
    TEST_CASE.assertFalse(second_write)
    TEST_CASE.assertEqual(first_payload, seed_demo_tasks.SNAPSHOT_PAYLOAD)
    TEST_CASE.assertEqual(second_content, first_content)
    TEST_CASE.assertEqual(len(first_payload["tasks"]), 3)
    TEST_CASE.assertEqual(
        [task["id"] for task in first_payload["tasks"]],
        ["delivery", "quote", "receipts"],
    )


@pytest.mark.anyio
async def test_seed_snapshot_is_not_served_or_bootstrapped(
    tmp_path: Path,
) -> None:
    """Seed data remains separate from public FastAPI responses."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-003
    # AC-005: verifies clean HTTP responses do not expose fixture records.
    seed_demo_tasks.write_snapshot(tmp_path / ".buildiq" / "task-snapshot.json")

    dist_dir = tmp_path / "dist"
    assets_dir = dist_dir / "assets"
    dist_dir.mkdir()
    assets_dir.mkdir()
    index_file = dist_dir / "index.html"
    index_file.write_text("<main><h1>My tasks</h1></main>", encoding="utf-8")

    main.app.state.index_file = index_file
    main.app.state.assets_dir = assets_dir

    try:
        transport = ASGITransport(app=main.app)
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            health_response = await client.get("/api/health")
            index_response = await client.get("/")
            snapshot_response = await client.get(
                "/.buildiq/task-snapshot.json",
            )
            task_api_response = await client.get("/api/tasks")

        public_payload = f"{health_response.text}\n{index_response.text}"

        TEST_CASE.assertEqual(health_response.status_code, 200)
        TEST_CASE.assertEqual(index_response.status_code, 200)
        TEST_CASE.assertEqual(snapshot_response.status_code, 404)
        TEST_CASE.assertEqual(task_api_response.status_code, 404)
        TEST_CASE.assertNotIn("Confirm Friday", public_payload)
        TEST_CASE.assertNotIn("Review the supplier quote", public_payload)
        TEST_CASE.assertNotIn("File last month", public_payload)
    finally:
        del main.app.state.index_file
        del main.app.state.assets_dir


def test_task_004_seed_rerun_uses_temporary_artifact_dir(
    tmp_path: Path,
) -> None:
    """First seed and rerun stay isolated from repository state."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-004
    # AC-006: verifies seeding is idempotent in a temporary artifact dir.
    artifact_dir = tmp_path / "artifacts" / "browser-state"
    snapshot_path = artifact_dir / "task-snapshot.json"

    first_write = seed_demo_tasks.write_snapshot(snapshot_path)
    seeded_payload = json.loads(snapshot_path.read_text(encoding="utf-8"))
    second_write = seed_demo_tasks.write_snapshot(snapshot_path)
    rerun_payload = json.loads(snapshot_path.read_text(encoding="utf-8"))

    TEST_CASE.assertTrue(first_write)
    TEST_CASE.assertFalse(second_write)
    TEST_CASE.assertEqual(seeded_payload, seed_demo_tasks.SNAPSHOT_PAYLOAD)
    TEST_CASE.assertEqual(rerun_payload, seeded_payload)
    TEST_CASE.assertTrue(snapshot_path.is_file())
    TEST_CASE.assertEqual(snapshot_path.parent, artifact_dir)
