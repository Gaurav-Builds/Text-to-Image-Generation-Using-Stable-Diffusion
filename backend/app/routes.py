"""REST & Server-Sent Events (SSE) routes for DiffuStudio backend."""

from __future__ import annotations

import asyncio
import io
import json
import time
import uuid
from typing import List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from PIL import Image

from .config import (
    ASPECT_RATIOS,
    DEFAULT_MODEL_ID,
    MODEL_CATALOG,
    OUTPUTS_DIR,
    SCHEDULERS,
)
from .presets import (
    NEGATIVE_PROMPT_TEMPLATES,
    SAMPLE_PROMPTS,
    STYLE_PRESETS,
    enhance_prompt_text,
)
from .schemas import (
    ConfigResponse,
    EnhancePromptRequest,
    EnhancePromptResponse,
    FavoriteUpdateRequest,
    GeneratedImageRecord,
    GenerateRequest,
    GenerateResponse,
    ModelLoadRequest,
    SystemHealthResponse,
)
from .sd_engine import StableDiffusionEngine
from .storage import HistoryStore

router = APIRouter(prefix="/api", tags=["Stable Diffusion"])

engine = StableDiffusionEngine()
store = HistoryStore()


@router.get("/health", response_model=SystemHealthResponse)
async def get_health() -> SystemHealthResponse:
    return SystemHealthResponse(**engine.get_health(history_count=store.count()))


@router.get("/config", response_model=ConfigResponse)
async def get_config() -> ConfigResponse:
    return ConfigResponse(
        models=list(MODEL_CATALOG.values()),
        schedulers=SCHEDULERS,
        aspect_ratios=ASPECT_RATIOS,
        style_presets=STYLE_PRESETS,
        negative_templates=NEGATIVE_PROMPT_TEMPLATES,
        sample_prompts=SAMPLE_PROMPTS,
        default_model_id=DEFAULT_MODEL_ID,
    )


@router.post("/prompt/enhance", response_model=EnhancePromptResponse)
async def enhance_prompt(req: EnhancePromptRequest) -> EnhancePromptResponse:
    enhanced = enhance_prompt_text(req.prompt, req.style_id)
    return EnhancePromptResponse(original_prompt=req.prompt, enhanced_prompt=enhanced)


@router.post("/models/load")
async def preload_model(req: ModelLoadRequest):
    try:
        meta = await asyncio.to_thread(engine.preload_model, req.model_id)
        return {"status": "loaded", "model": meta}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/models/unload")
async def unload_model():
    await asyncio.to_thread(engine.unload_model)
    return {"status": "unloaded"}


@router.post("/generate", response_model=GenerateResponse)
async def generate_txt2img(req: GenerateRequest) -> GenerateResponse:
    job_id = req.job_id or uuid.uuid4().hex[:12]
    t0 = time.perf_counter()

    try:
        raw_results = await asyncio.to_thread(
            engine.generate_txt2img,
            job_id=job_id,
            prompt=req.prompt,
            negative_prompt=req.negative_prompt,
            model_id=req.model_id,
            style_id=req.style_id,
            scheduler=req.scheduler,
            width=req.width,
            height=req.height,
            steps=req.steps,
            guidance_scale=req.guidance_scale,
            seed=req.seed,
            num_images=req.num_images,
        )
    except InterruptedError:
        raise HTTPException(status_code=499, detail="Generation cancelled by user.")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Generation failed: {exc}")

    records: List[GeneratedImageRecord] = []
    for item in raw_results:
        saved = store.save_image_and_record(
            item["image"],
            mode="txt2img",
            prompt=req.prompt,
            effective_prompt=item["effective_prompt"],
            negative_prompt=item["effective_negative"],
            model_id=item["model_id"],
            model_name=item["model_name"],
            style_id=req.style_id,
            scheduler=req.scheduler,
            width=req.width,
            height=req.height,
            steps=req.steps,
            guidance_scale=item["guidance_scale"],
            seed=item["seed"],
            generation_time_sec=item["generation_time_sec"],
            peak_vram_mb=item["peak_vram_mb"],
            device=item["device"],
        )
        records.append(GeneratedImageRecord(**saved))

    return GenerateResponse(
        job_id=job_id,
        images=records,
        total_time_sec=round(time.perf_counter() - t0, 2),
    )


@router.post("/img2img", response_model=GenerateResponse)
async def generate_img2img(
    image: UploadFile = File(...),
    prompt: str = Form(...),
    negative_prompt: str = Form(default=""),
    model_id: str = Form(default=DEFAULT_MODEL_ID),
    style_id: str = Form(default="none"),
    scheduler: str = Form(default="dpmpp_2m_karras"),
    width: int = Form(default=512),
    height: int = Form(default=512),
    steps: int = Form(default=25),
    guidance_scale: float = Form(default=7.5),
    strength: float = Form(default=0.65),
    seed: Optional[str] = Form(default=None),
    num_images: int = Form(default=1),
    job_id: Optional[str] = Form(default=None),
) -> GenerateResponse:
    if not prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty.")

    raw_bytes = await image.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")

    try:
        pil_image = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file. Upload PNG, JPG, or WEBP.")

    # Sanitize dimensions and parameters
    width = max(256, min(768, (width // 8) * 8))
    height = max(256, min(768, (height // 8) * 8))
    steps = max(1, min(60, steps))
    strength = max(0.1, min(0.98, strength))
    num_images = max(1, min(4, num_images))
    parsed_seed: Optional[int] = None
    if seed is not None and str(seed).strip() != "":
        try:
            parsed_seed = int(seed)
        except ValueError:
            parsed_seed = None

    active_job_id = job_id or uuid.uuid4().hex[:12]
    t0 = time.perf_counter()

    try:
        prepared_src, raw_results = await asyncio.to_thread(
            engine.generate_img2img,
            job_id=active_job_id,
            init_image=pil_image,
            prompt=prompt,
            negative_prompt=negative_prompt,
            model_id=model_id,
            style_id=style_id,
            scheduler=scheduler,
            width=width,
            height=height,
            steps=steps,
            guidance_scale=guidance_scale,
            strength=strength,
            seed=parsed_seed,
            num_images=num_images,
        )
    except InterruptedError:
        raise HTTPException(status_code=499, detail="Generation cancelled by user.")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Img2Img generation failed: {exc}")

    source_filename = store.save_uploaded_source(prepared_src)

    records: List[GeneratedImageRecord] = []
    for item in raw_results:
        saved = store.save_image_and_record(
            item["image"],
            mode="img2img",
            prompt=prompt,
            effective_prompt=item["effective_prompt"],
            negative_prompt=item["effective_negative"],
            model_id=item["model_id"],
            model_name=item["model_name"],
            style_id=style_id,
            scheduler=scheduler,
            width=width,
            height=height,
            steps=steps,
            guidance_scale=item["guidance_scale"],
            seed=item["seed"],
            strength=strength,
            source_filename=source_filename,
            generation_time_sec=item["generation_time_sec"],
            peak_vram_mb=item["peak_vram_mb"],
            device=item["device"],
        )
        records.append(GeneratedImageRecord(**saved))

    return GenerateResponse(
        job_id=active_job_id,
        images=records,
        total_time_sec=round(time.perf_counter() - t0, 2),
    )


@router.get("/progress/{job_id}")
async def stream_progress(job_id: str):
    """Server-Sent Events stream for real-time diffusion denoising progress."""

    async def event_generator():
        last_payload = ""
        idle_ticks = 0
        while True:
            state = engine.progress.get(job_id)
            if state is not None:
                payload = json.dumps(state)
                if payload != last_payload:
                    yield f"data: {payload}\n\n"
                    last_payload = payload
                if state["status"] in ("completed", "error", "cancelled"):
                    break
            else:
                idle_ticks += 1
                if idle_ticks > 60:  # ~15s timeout if job never registered
                    break
            await asyncio.sleep(0.25)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/jobs/{job_id}/cancel")
async def cancel_job(job_id: str):
    engine.progress.cancel(job_id)
    return {"status": "cancelling", "job_id": job_id}


@router.get("/history", response_model=List[GeneratedImageRecord])
async def list_history(
    search: Optional[str] = Query(default=None),
    mode: Optional[str] = Query(default=None),
    model_id: Optional[str] = Query(default=None),
    favorites_only: bool = Query(default=False),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> List[GeneratedImageRecord]:
    rows = store.list_records(
        search=search,
        mode=mode,
        model_id=model_id,
        favorites_only=favorites_only,
        limit=limit,
        offset=offset,
    )
    return [GeneratedImageRecord(**r) for r in rows]


@router.get("/history/{record_id}", response_model=GeneratedImageRecord)
async def get_history_item(record_id: str) -> GeneratedImageRecord:
    record = store.get_record(record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Image record not found.")
    return GeneratedImageRecord(**record)


@router.patch("/history/{record_id}/favorite", response_model=GeneratedImageRecord)
async def toggle_favorite(record_id: str, body: FavoriteUpdateRequest) -> GeneratedImageRecord:
    record = store.set_favorite(record_id, body.favorite)
    if not record:
        raise HTTPException(status_code=404, detail="Image record not found.")
    return GeneratedImageRecord(**record)


@router.delete("/history/{record_id}")
async def delete_history_item(record_id: str):
    deleted = store.delete_record(record_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Image record not found.")
    return {"status": "deleted", "id": record_id}


@router.get("/history/{record_id}/download")
async def download_image(record_id: str):
    record = store.get_record(record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Image record not found.")
    path = OUTPUTS_DIR / record["filename"]
    if not path.exists():
        raise HTTPException(status_code=404, detail="Image file missing on disk.")
    return FileResponse(
        path=path,
        media_type="image/png",
        filename=f"diffustudio_{record['id']}_seed{record['seed']}.png",
    )
