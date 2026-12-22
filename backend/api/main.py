"""FastAPI entry point for preview health checks."""

from fastapi import FastAPI

app = FastAPI(title="Simple To-Do List")


@app.get("/api/health")
async def health() -> dict[str, str]:
    """Report that the preview API is available."""
    return {"status": "ok"}
