"""FastAPI entry point for DiffuStudio — Text-to-Image Generation Using Stable Diffusion."""

import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import OUTPUTS_DIR
from app.routes import router as api_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)

app = FastAPI(
    title="DiffuStudio — Stable Diffusion Text-to-Image API",
    description=(
        "Local GPU-accelerated Text-to-Image and Image-to-Image Stable Diffusion API "
        "optimized for 4GB VRAM GPUs (RTX 3050) with style presets, live SSE progress, "
        "and SQLite + PNG metadata persistence."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.mount("/outputs", StaticFiles(directory=str(OUTPUTS_DIR)), name="outputs")


@app.get("/api")
async def api_root():
    return {
        "name": "DiffuStudio API",
        "docs": "/docs",
        "health": "/api/health",
        "config": "/api/config",
    }


# Optional: serve built frontend automatically if `frontend/dist` exists (must be mounted LAST)
_DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if _DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(_DIST_DIR), html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
