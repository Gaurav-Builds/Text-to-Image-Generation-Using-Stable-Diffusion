"""SQLite persistence and PNG metadata embedding for generated images."""

import json
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional, Dict, Any

from PIL import Image
from PIL.PngImagePlugin import PngInfo

from .config import DB_PATH, OUTPUTS_DIR, UPLOADS_DIR


class HistoryStore:
    """Thread-safe SQLite repository for generation history and file management."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = db_path
        self._lock = threading.Lock()
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS generations (
                    id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    mode TEXT NOT NULL,
                    prompt TEXT NOT NULL,
                    effective_prompt TEXT NOT NULL,
                    negative_prompt TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    model_name TEXT NOT NULL,
                    style_id TEXT NOT NULL,
                    scheduler TEXT NOT NULL,
                    width INTEGER NOT NULL,
                    height INTEGER NOT NULL,
                    steps INTEGER NOT NULL,
                    guidance_scale REAL NOT NULL,
                    seed INTEGER NOT NULL,
                    strength REAL,
                    source_filename TEXT,
                    generation_time_sec REAL NOT NULL,
                    peak_vram_mb REAL,
                    device TEXT NOT NULL,
                    favorite INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_generations_created_at ON generations(created_at DESC)"
            )
            conn.commit()

    def save_image_and_record(
        self,
        image: Image.Image,
        *,
        mode: str,
        prompt: str,
        effective_prompt: str,
        negative_prompt: str,
        model_id: str,
        model_name: str,
        style_id: str,
        scheduler: str,
        width: int,
        height: int,
        steps: int,
        guidance_scale: float,
        seed: int,
        generation_time_sec: float,
        device: str,
        peak_vram_mb: Optional[float] = None,
        strength: Optional[float] = None,
        source_filename: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Save PIL image with embedded PNG tEXt metadata and insert DB record."""
        record_id = uuid.uuid4().hex[:12]
        timestamp = datetime.now(timezone.utc)
        created_at = timestamp.isoformat()
        filename = f"{timestamp.strftime('%Y%m%d_%H%M%S')}_{record_id}.png"
        file_path = OUTPUTS_DIR / filename

        # Embed complete generation recipe into PNG chunks
        metadata_dict = {
            "id": record_id,
            "mode": mode,
            "prompt": prompt,
            "effective_prompt": effective_prompt,
            "negative_prompt": negative_prompt,
            "model_id": model_id,
            "model_name": model_name,
            "style_id": style_id,
            "scheduler": scheduler,
            "width": width,
            "height": height,
            "steps": steps,
            "guidance_scale": guidance_scale,
            "seed": seed,
            "strength": strength,
            "generation_time_sec": round(generation_time_sec, 2),
            "device": device,
            "created_at": created_at,
        }
        png_info = PngInfo()
        png_info.add_text("Software", "DiffuStudio - Stable Diffusion Web Studio")
        png_info.add_text("Prompt", effective_prompt)
        png_info.add_text("NegativePrompt", negative_prompt)
        png_info.add_text("Parameters", json.dumps(metadata_dict, ensure_ascii=False))

        image.save(file_path, format="PNG", pnginfo=png_info)

        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO generations (
                    id, filename, mode, prompt, effective_prompt, negative_prompt,
                    model_id, model_name, style_id, scheduler, width, height,
                    steps, guidance_scale, seed, strength, source_filename,
                    generation_time_sec, peak_vram_mb, device, favorite, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    record_id,
                    filename,
                    mode,
                    prompt,
                    effective_prompt,
                    negative_prompt,
                    model_id,
                    model_name,
                    style_id,
                    scheduler,
                    width,
                    height,
                    steps,
                    guidance_scale,
                    seed,
                    strength,
                    source_filename,
                    round(generation_time_sec, 3),
                    round(peak_vram_mb, 1) if peak_vram_mb is not None else None,
                    device,
                    created_at,
                ),
            )
            conn.commit()

        return self._row_to_dict(
            {
                "id": record_id,
                "filename": filename,
                "mode": mode,
                "prompt": prompt,
                "effective_prompt": effective_prompt,
                "negative_prompt": negative_prompt,
                "model_id": model_id,
                "model_name": model_name,
                "style_id": style_id,
                "scheduler": scheduler,
                "width": width,
                "height": height,
                "steps": steps,
                "guidance_scale": guidance_scale,
                "seed": seed,
                "strength": strength,
                "source_filename": source_filename,
                "generation_time_sec": round(generation_time_sec, 3),
                "peak_vram_mb": round(peak_vram_mb, 1) if peak_vram_mb is not None else None,
                "device": device,
                "favorite": 0,
                "created_at": created_at,
            }
        )

    def save_uploaded_source(self, image: Image.Image) -> str:
        """Persist resized source image for img2img history comparison."""
        filename = f"src_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:8]}.png"
        image.save(UPLOADS_DIR / filename, format="PNG")
        return filename

    def list_records(
        self,
        *,
        search: Optional[str] = None,
        mode: Optional[str] = None,
        model_id: Optional[str] = None,
        favorites_only: bool = False,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Dict[str, Any]]:
        clauses = []
        params: List[Any] = []

        if search and search.strip():
            q = f"%{search.strip()}%"
            clauses.append("(prompt LIKE ? OR effective_prompt LIKE ? OR model_name LIKE ? OR style_id LIKE ?)")
            params.extend([q, q, q, q])
        if mode in ("txt2img", "img2img"):
            clauses.append("mode = ?")
            params.append(mode)
        if model_id and model_id != "all":
            clauses.append("model_id = ?")
            params.append(model_id)
        if favorites_only:
            clauses.append("favorite = 1")

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql = f"SELECT * FROM generations {where_sql} ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])

        with self._lock, self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [self._row_to_dict(dict(r)) for r in rows]

    def get_record(self, record_id: str) -> Optional[Dict[str, Any]]:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM generations WHERE id = ?", (record_id,)).fetchone()
        return self._row_to_dict(dict(row)) if row else None

    def set_favorite(self, record_id: str, favorite: bool) -> Optional[Dict[str, Any]]:
        with self._lock, self._connect() as conn:
            conn.execute(
                "UPDATE generations SET favorite = ? WHERE id = ?",
                (1 if favorite else 0, record_id),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM generations WHERE id = ?", (record_id,)).fetchone()
        return self._row_to_dict(dict(row)) if row else None

    def delete_record(self, record_id: str) -> bool:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT filename FROM generations WHERE id = ?", (record_id,)).fetchone()
            if not row:
                return False
            filename = row["filename"]
            conn.execute("DELETE FROM generations WHERE id = ?", (record_id,))
            conn.commit()

        img_path = OUTPUTS_DIR / filename
        if img_path.exists():
            try:
                img_path.unlink()
            except OSError:
                pass
        return True

    def count(self) -> int:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) AS cnt FROM generations").fetchone()
        return int(row["cnt"]) if row else 0

    @staticmethod
    def _row_to_dict(row: Dict[str, Any]) -> Dict[str, Any]:
        source_filename = row.get("source_filename")
        return {
            "id": row["id"],
            "filename": row["filename"],
            "image_url": f"/outputs/{row['filename']}",
            "mode": row["mode"],
            "prompt": row["prompt"],
            "effective_prompt": row["effective_prompt"],
            "negative_prompt": row["negative_prompt"],
            "model_id": row["model_id"],
            "model_name": row["model_name"],
            "style_id": row["style_id"],
            "scheduler": row["scheduler"],
            "width": row["width"],
            "height": row["height"],
            "steps": row["steps"],
            "guidance_scale": row["guidance_scale"],
            "seed": row["seed"],
            "strength": row.get("strength"),
            "source_image_url": f"/outputs/uploads/{source_filename}" if source_filename else None,
            "generation_time_sec": row["generation_time_sec"],
            "peak_vram_mb": row.get("peak_vram_mb"),
            "device": row["device"],
            "favorite": bool(row["favorite"]),
            "created_at": row["created_at"],
        }
