"""Preview and packaged delivery contract tests."""

from pathlib import Path
from unittest import TestCase

import pytest
from httpx import ASGITransport, AsyncClient

from api import main

TEST_CASE = TestCase()
pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    """Run async integration tests on asyncio."""
    return "asyncio"


def _clear_package_overrides() -> None:
    """Remove package path overrides set by delivery tests."""
    for attribute in ("index_file", "assets_dir"):
        if hasattr(main.app.state, attribute):
            delattr(main.app.state, attribute)


async def test_health_is_safe_without_packaged_build(
    tmp_path: Path,
) -> None:
    """Health remains available when no React package exists."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-004
    # AC-006: verifies local preview health does not require a build.
    missing_dist = tmp_path / "missing-dist"
    main.app.state.index_file = missing_dist / "index.html"
    main.app.state.assets_dir = missing_dist / "assets"

    try:
        transport = ASGITransport(app=main.app)
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            health_response = await client.get("/api/health")
            entry_response = await client.get("/")
            task_response = await client.get("/api/tasks")

        TEST_CASE.assertEqual(health_response.status_code, 200)
        TEST_CASE.assertEqual(health_response.json(), {"status": "ok"})
        TEST_CASE.assertEqual(entry_response.status_code, 503)
        TEST_CASE.assertEqual(task_response.status_code, 404)
        TEST_CASE.assertNotIn("tasks", health_response.text)
    finally:
        _clear_package_overrides()


async def test_packaged_delivery_serves_assets_and_rejects_task_api(
    tmp_path: Path,
) -> None:
    """Packaged entry and assets are served from one isolated build."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-004
    # AC-006: verifies packaged delivery, missing asset 404, and no API.
    dist_dir = tmp_path / "dist"
    assets_dir = dist_dir / "assets"
    assets_dir.mkdir(parents=True)
    index_file = dist_dir / "index.html"
    style_file = assets_dir / "index-abc123.css"
    script_file = assets_dir / "index-abc123.js"

    index_file.write_text(
        (
            '<div id="root"></div>\n'
            '<link rel="stylesheet" href="/assets/index-abc123.css">\n'
            '<script type="module" src="/assets/index-abc123.js"></script>'
        ),
        encoding="utf-8",
    )
    style_file.write_text("body { color: #111; }\n", encoding="utf-8")
    script_file.write_text("console.log('simpledo');\n", encoding="utf-8")

    main.app.state.index_file = index_file
    main.app.state.assets_dir = assets_dir

    try:
        transport = ASGITransport(app=main.app)
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            entry_response = await client.get("/")
            style_response = await client.get("/assets/index-abc123.css")
            script_response = await client.get("/assets/index-abc123.js")
            missing_asset_response = await client.get("/assets/missing.css")
            escape_response = await client.get("/assets/../index.html")
            task_list_response = await client.get("/api/tasks")
            task_detail_response = await client.get("/api/tasks/delivery")

        TEST_CASE.assertEqual(entry_response.status_code, 200)
        TEST_CASE.assertIn("text/html", entry_response.headers["content-type"])
        TEST_CASE.assertIn("/assets/index-abc123.css", entry_response.text)
        TEST_CASE.assertIn("/assets/index-abc123.js", entry_response.text)
        TEST_CASE.assertEqual(style_response.status_code, 200)
        TEST_CASE.assertIn("text/css", style_response.headers["content-type"])
        TEST_CASE.assertEqual(
            style_response.text,
            "body { color: #111; }\n",
        )
        TEST_CASE.assertEqual(script_response.status_code, 200)
        TEST_CASE.assertIn(
            "javascript",
            script_response.headers["content-type"],
        )
        TEST_CASE.assertEqual(
            script_response.text,
            "console.log('simpledo');\n",
        )
        TEST_CASE.assertEqual(missing_asset_response.status_code, 404)
        TEST_CASE.assertEqual(escape_response.status_code, 404)
        TEST_CASE.assertEqual(task_list_response.status_code, 404)
        TEST_CASE.assertEqual(task_detail_response.status_code, 404)
    finally:
        _clear_package_overrides()
