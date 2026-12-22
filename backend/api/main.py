"""FastAPI entry point for preview and packaged web delivery."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="Simple To-Do List")

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = REPOSITORY_ROOT / "frontend" / "dist"
INDEX_FILE = DIST_DIR / "index.html"
ASSETS_DIR = DIST_DIR / "assets"


class HealthResponse(BaseModel):
    """Preview health response payload."""

    status: str


def _get_package_paths() -> tuple[Path, Path]:
    """Return the configured React entry and asset directory paths."""
    index_file = getattr(app.state, "index_file", INDEX_FILE)
    assets_dir = getattr(app.state, "assets_dir", ASSETS_DIR)

    return index_file, assets_dir


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """Report that the preview API is available."""
    return HealthResponse(status="ok")


def _resolve_asset(asset_path: str, assets_dir: Path) -> Path:
    """Resolve a bundled asset path without allowing directory escapes."""
    resolved_assets_dir = assets_dir.resolve()
    candidate = (assets_dir / asset_path).resolve()

    if not candidate.is_relative_to(resolved_assets_dir):
        raise HTTPException(status_code=404, detail="Asset not found")

    if not candidate.is_file():
        raise HTTPException(status_code=404, detail="Asset not found")

    return candidate


@app.get("/")
def serve_index() -> FileResponse:
    """Serve the packaged React entry point when production assets exist."""
    index_file, _ = _get_package_paths()

    if not index_file.is_file():
        raise HTTPException(
            status_code=503,
            detail="Packaged React entry is unavailable",
        )

    return FileResponse(index_file, media_type="text/html")


@app.get("/assets/{asset_path:path}")
def serve_asset(asset_path: str) -> FileResponse:
    """Serve immutable assets emitted by the React package build."""
    _, assets_dir = _get_package_paths()

    return FileResponse(_resolve_asset(asset_path, assets_dir))
