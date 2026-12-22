"""Packaged React delivery tests."""

from pathlib import Path
from unittest import TestCase

from fastapi.testclient import TestClient

from api import main

TEST_CASE = TestCase()


def test_packaged_app_serves_index_assets_and_asset_404(
    tmp_path: Path,
) -> None:
    """Packaged files are served without masking missing paths."""
    # run_id=a5bda8abe49e471fb5cae49f967b1097 task_id=TASK-002
    # AC-003: verifies index serving, asset content type, and 404s.
    dist_dir = tmp_path / "dist"
    assets_dir = dist_dir / "assets"
    assets_dir.mkdir(parents=True)
    index_file = dist_dir / "index.html"
    script_file = assets_dir / "index-abc123.js"

    index_file.write_text(
        '<div id="root"></div><script src="/assets/index-abc123.js"></script>',
        encoding="utf-8",
    )
    script_file.write_text("console.log('simpledo');", encoding="utf-8")

    main.app.state.index_file = index_file
    main.app.state.assets_dir = assets_dir

    try:
        client = TestClient(main.app)

        index_response = client.get("/")
        asset_response = client.get("/assets/index-abc123.js")
        missing_asset_response = client.get("/assets/missing.js")
        api_fallback_response = client.get("/api/missing")

        TEST_CASE.assertEqual(index_response.status_code, 200)
        TEST_CASE.assertIn(
            "text/html",
            index_response.headers["content-type"],
        )
        TEST_CASE.assertIn("/assets/index-abc123.js", index_response.text)
        TEST_CASE.assertEqual(asset_response.status_code, 200)
        TEST_CASE.assertIn(
            "javascript",
            asset_response.headers["content-type"],
        )
        TEST_CASE.assertEqual(asset_response.text, "console.log('simpledo');")
        TEST_CASE.assertEqual(missing_asset_response.status_code, 404)
        TEST_CASE.assertEqual(api_fallback_response.status_code, 404)
    finally:
        del main.app.state.index_file
        del main.app.state.assets_dir
