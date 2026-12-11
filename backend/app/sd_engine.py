"""Stable Diffusion inference engine tuned for 4GB VRAM GPUs (RTX 3050) and CPU fallback."""

from __future__ import annotations

import gc
import importlib.util
import logging
import os
import random
import subprocess
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

# Prefer standard HTTPS downloads over hf_xet CAS endpoints, which can fail on some networks/firewalls
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

from PIL import Image, ImageOps

from .config import DEFAULT_MODEL_ID, LOW_VRAM_THRESHOLD_GB, MODEL_CATALOG
from .presets import apply_style_preset

logger = logging.getLogger("diffustudio.engine")

# Lazy-loaded ML modules so FastAPI starts in <1s instead of blocking on PyTorch DLL init
torch: Any = None
diffusers: Any = None
DDIMScheduler: Any = None
DPMSolverMultistepScheduler: Any = None
EulerAncestralDiscreteScheduler: Any = None
EulerDiscreteScheduler: Any = None
PNDMScheduler: Any = None
StableDiffusionImg2ImgPipeline: Any = None
StableDiffusionPipeline: Any = None
UniPCMultistepScheduler: Any = None

TORCH_AVAILABLE: bool = importlib.util.find_spec("torch") is not None
DIFFUSERS_AVAILABLE: bool = importlib.util.find_spec("diffusers") is not None
TORCH_IMPORT_ERROR: Optional[str] = None
DIFFUSERS_IMPORT_ERROR: Optional[str] = None
_ML_MODULES_LOADED: bool = False
_ML_IMPORT_LOCK = threading.Lock()


def ensure_ml_modules_loaded() -> Tuple[bool, bool]:
    """Lazily import PyTorch and Diffusers on first inference or explicit check."""
    global torch, diffusers, DDIMScheduler, DPMSolverMultistepScheduler
    global EulerAncestralDiscreteScheduler, EulerDiscreteScheduler
    global PNDMScheduler, StableDiffusionImg2ImgPipeline, StableDiffusionPipeline
    global UniPCMultistepScheduler, TORCH_AVAILABLE, DIFFUSERS_AVAILABLE
    global TORCH_IMPORT_ERROR, DIFFUSERS_IMPORT_ERROR, _ML_MODULES_LOADED

    if _ML_MODULES_LOADED:
        return TORCH_AVAILABLE, DIFFUSERS_AVAILABLE

    with _ML_IMPORT_LOCK:
        if _ML_MODULES_LOADED:
            return TORCH_AVAILABLE, DIFFUSERS_AVAILABLE

        try:
            import torch as _torch

            torch = _torch
            TORCH_AVAILABLE = True
            TORCH_IMPORT_ERROR = None
        except Exception as exc:
            torch = None
            TORCH_AVAILABLE = False
            TORCH_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"

        try:
            import diffusers as _diffusers
            from diffusers import (
                DDIMScheduler as _DDIM,
                DPMSolverMultistepScheduler as _DPM,
                EulerAncestralDiscreteScheduler as _EulerA,
                EulerDiscreteScheduler as _Euler,
                PNDMScheduler as _PNDM,
                StableDiffusionImg2ImgPipeline as _SDImg2Img,
                StableDiffusionPipeline as _SDPipe,
                UniPCMultistepScheduler as _UniPC,
            )

            diffusers = _diffusers
            DDIMScheduler = _DDIM
            DPMSolverMultistepScheduler = _DPM
            EulerAncestralDiscreteScheduler = _EulerA
            EulerDiscreteScheduler = _Euler
            PNDMScheduler = _PNDM
            StableDiffusionImg2ImgPipeline = _SDImg2Img
            StableDiffusionPipeline = _SDPipe
            UniPCMultistepScheduler = _UniPC
            DIFFUSERS_AVAILABLE = True
            DIFFUSERS_IMPORT_ERROR = None
        except Exception as exc:
            diffusers = None
            DIFFUSERS_AVAILABLE = False
            DIFFUSERS_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"

        _ML_MODULES_LOADED = True
        return TORCH_AVAILABLE, DIFFUSERS_AVAILABLE


def _detect_gpu_via_nvidia_smi() -> Tuple[bool, str, float]:
    """Fast non-blocking GPU probe using nvidia-smi before PyTorch is imported."""
    try:
        out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=3,
        ).strip()
        if out:
            first_line = out.splitlines()[0]
            name, mem_mb = [p.strip() for p in first_line.split(",")[:2]]
            return True, name, round(float(mem_mb) / 1024.0, 2)
    except Exception:
        pass
    return False, "CPU (CUDA unavailable)", 0.0


class JobProgressStore:
    """In-memory thread-safe tracker for active/recent generation jobs (SSE streaming)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._jobs: Dict[str, Dict[str, Any]] = {}
        self._cancelled: set[str] = set()

    def update(self, job_id: str, **fields: Any) -> Dict[str, Any]:
        with self._lock:
            current = self._jobs.get(
                job_id,
                {
                    "job_id": job_id,
                    "status": "queued",
                    "stage": "Preparing request",
                    "step": 0,
                    "total_steps": 0,
                    "image_index": 0,
                    "num_images": 1,
                    "percent": 0,
                    "elapsed_sec": 0.0,
                    "error": None,
                    "updated_at": time.time(),
                },
            )
            current.update(fields)
            current["updated_at"] = time.time()
            self._jobs[job_id] = current
            # Keep memory bounded
            if len(self._jobs) > 64:
                oldest_keys = sorted(
                    self._jobs.keys(), key=lambda k: self._jobs[k]["updated_at"]
                )[:16]
                for key in oldest_keys:
                    self._jobs.pop(key, None)
                    self._cancelled.discard(key)
            return dict(current)

    def get(self, job_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            item = self._jobs.get(job_id)
            return dict(item) if item else None

    def cancel(self, job_id: str) -> None:
        with self._lock:
            self._cancelled.add(job_id)
            if job_id in self._jobs:
                self._jobs[job_id]["stage"] = "Cancelling..."
                self._jobs[job_id]["updated_at"] = time.time()

    def is_cancelled(self, job_id: str) -> bool:
        with self._lock:
            return job_id in self._cancelled

    def clear_cancel(self, job_id: str) -> None:
        with self._lock:
            self._cancelled.discard(job_id)


class StableDiffusionEngine:
    """Manages Stable Diffusion txt2img and img2img pipelines with 4GB VRAM optimizations."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._txt2img_pipe: Any = None
        self._img2img_pipe: Any = None
        self._loaded_model_id: Optional[str] = None
        self._loaded_repo_id: Optional[str] = None
        self._current_scheduler_id: Optional[str] = None
        self._is_busy: bool = False
        self._active_job_status: Optional[str] = None
        self.progress = JobProgressStore()

        has_gpu, gpu_name, gpu_vram = _detect_gpu_via_nvidia_smi()
        self.cuda_available = has_gpu
        self.device_name = gpu_name
        self.vram_total_gb = gpu_vram
        self.device = "cuda" if has_gpu else "cpu"
        self.dtype: Any = None
        self.low_vram_mode = bool(has_gpu and gpu_vram <= LOW_VRAM_THRESHOLD_GB)

        logger.info(
            "Initialized StableDiffusionEngine | device=%s | vram=%.2f GB | low_vram=%s",
            self.device_name,
            self.vram_total_gb,
            self.low_vram_mode,
        )

    def _sync_torch_device(self) -> None:
        """Synchronize runtime device/dtype after lazy-importing torch."""
        if torch is not None and torch.cuda.is_available():
            props = torch.cuda.get_device_properties(0)
            self.cuda_available = True
            self.device_name = props.name
            self.vram_total_gb = round(props.total_memory / (1024**3), 2)
            self.device = "cuda"
            self.dtype = torch.float16
            self.low_vram_mode = self.vram_total_gb <= LOW_VRAM_THRESHOLD_GB
        else:
            self.cuda_available = False
            self.device_name = "CPU (CUDA unavailable in PyTorch)"
            self.vram_total_gb = 0.0
            self.device = "cpu"
            self.dtype = torch.float32 if torch is not None else None
            self.low_vram_mode = False

    def get_health(self, history_count: int = 0) -> Dict[str, Any]:
        vram_allocated = 0.0
        vram_reserved = 0.0
        if self.cuda_available and torch is not None and torch.cuda.is_available():
            vram_allocated = round(torch.cuda.memory_allocated(0) / (1024**3), 2)
            vram_reserved = round(torch.cuda.memory_reserved(0) / (1024**3), 2)

        model_name = None
        if self._loaded_model_id:
            model_name = MODEL_CATALOG.get(self._loaded_model_id, {}).get(
                "name", self._loaded_model_id
            )

        return {
            "status": "ready" if (TORCH_AVAILABLE and DIFFUSERS_AVAILABLE) else "missing_ml_deps",
            "torch_installed": TORCH_AVAILABLE,
            "diffusers_installed": DIFFUSERS_AVAILABLE,
            "cuda_available": self.cuda_available,
            "device_name": self.device_name,
            "vram_total_gb": self.vram_total_gb,
            "vram_allocated_gb": vram_allocated,
            "vram_reserved_gb": vram_reserved,
            "low_vram_mode": self.low_vram_mode,
            "loaded_model_id": self._loaded_model_id,
            "loaded_model_name": model_name,
            "is_busy": self._is_busy,
            "active_job_status": self._active_job_status,
            "history_count": history_count,
        }

    def _resolve_model(self, model_id: str) -> Tuple[str, str, Dict[str, Any]]:
        """Resolve catalog ID or custom Hugging Face repo_id."""
        if model_id in MODEL_CATALOG:
            meta = MODEL_CATALOG[model_id]
            return model_id, meta["repo_id"], meta
        # Allow custom Hugging Face repo IDs (e.g. "owner/repo")
        if "/" in model_id:
            meta = {
                "id": model_id,
                "repo_id": model_id,
                "name": model_id.split("/")[-1],
                "supports_negative_prompt": True,
                "default_steps": 25,
                "default_cfg": 7.5,
            }
            return model_id, model_id, meta
        fallback = MODEL_CATALOG[DEFAULT_MODEL_ID]
        return DEFAULT_MODEL_ID, fallback["repo_id"], fallback

    def unload_model(self) -> None:
        """Free currently loaded pipeline and clear CUDA memory."""
        if self._txt2img_pipe is not None or self._img2img_pipe is not None:
            logger.info("Unloading model: %s", self._loaded_model_id)
            self._img2img_pipe = None
            self._txt2img_pipe = None
            self._loaded_model_id = None
            self._loaded_repo_id = None
            self._current_scheduler_id = None
            gc.collect()
            if self.cuda_available and torch is not None and torch.cuda.is_available():
                torch.cuda.empty_cache()
                torch.cuda.ipc_collect()

    def _apply_memory_optimizations(self, pipe: Any, sequential: bool = False) -> None:
        """Apply RTX 3050 4GB VRAM memory optimizations."""
        if hasattr(pipe, "enable_attention_slicing"):
            pipe.enable_attention_slicing("auto")
        if hasattr(pipe, "enable_vae_slicing"):
            pipe.enable_vae_slicing()
        if hasattr(pipe, "enable_vae_tiling"):
            pipe.enable_vae_tiling()

        if self.cuda_available:
            if sequential and hasattr(pipe, "enable_sequential_cpu_offload"):
                logger.info("Applying sequential CPU offload (ultra-low VRAM mode)")
                pipe.enable_sequential_cpu_offload()
            elif self.low_vram_mode and hasattr(pipe, "enable_model_cpu_offload"):
                try:
                    logger.info("Applying model CPU offload for %.2f GB VRAM GPU", self.vram_total_gb)
                    pipe.enable_model_cpu_offload()
                except Exception as exc:
                    logger.warning("Model CPU offload unavailable (%s); moving pipeline directly to CUDA", exc)
                    pipe.to("cuda")
            else:
                pipe.to("cuda")
        else:
            pipe.to("cpu")

    def _configure_scheduler(self, pipe: Any, scheduler_id: str) -> None:
        """Swap the diffusion noise scheduler without reloading model weights."""
        if not DIFFUSERS_AVAILABLE:
            return
        if self._current_scheduler_id == scheduler_id:
            return

        cfg = pipe.scheduler.config
        try:
            if scheduler_id == "dpmpp_2m_karras":
                pipe.scheduler = DPMSolverMultistepScheduler.from_config(
                    cfg, use_karras_sigmas=True
                )
            elif scheduler_id == "euler_a":
                pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(cfg)
            elif scheduler_id == "euler":
                pipe.scheduler = EulerDiscreteScheduler.from_config(cfg)
            elif scheduler_id == "ddim":
                pipe.scheduler = DDIMScheduler.from_config(cfg)
            elif scheduler_id == "unipc":
                pipe.scheduler = UniPCMultistepScheduler.from_config(cfg)
            elif scheduler_id == "pndm":
                pipe.scheduler = PNDMScheduler.from_config(cfg)
            else:
                pipe.scheduler = DPMSolverMultistepScheduler.from_config(
                    cfg, use_karras_sigmas=True
                )
            self._current_scheduler_id = scheduler_id
            if self._img2img_pipe is not None:
                self._img2img_pipe.scheduler = pipe.scheduler
        except Exception as exc:
            logger.warning("Could not switch to scheduler '%s': %s", scheduler_id, exc)

    def load_model(self, model_id: str, job_id: Optional[str] = None) -> Dict[str, Any]:
        """Load (or reuse) a Stable Diffusion pipeline by catalog ID or HF repo ID."""
        torch_ok, diffusers_ok = ensure_ml_modules_loaded()
        if not torch_ok or not diffusers_ok:
            details = "; ".join(
                err for err in (TORCH_IMPORT_ERROR, DIFFUSERS_IMPORT_ERROR) if err
            )
            raise RuntimeError(
                "PyTorch and/or Hugging Face Diffusers failed to load. "
                + (f"Details: {details}. " if details else "")
                + "Check README.md for CUDA PyTorch setup and Windows Smart App Control notes."
            )

        self._sync_torch_device()

        resolved_id, repo_id, meta = self._resolve_model(model_id)

        if self._loaded_model_id == resolved_id and self._txt2img_pipe is not None:
            return meta

        self.unload_model()

        if job_id:
            self.progress.update(
                job_id,
                status="loading_model",
                stage=f"Loading {meta['name']} (first download may take a few minutes)...",
                percent=5,
            )

        self._active_job_status = f"Loading {meta['name']}..."
        logger.info("Loading model %s (%s) on %s (%s)", resolved_id, repo_id, self.device, self.dtype)

        load_kwargs: Dict[str, Any] = {
            "torch_dtype": self.dtype,
            "safety_checker": None,
            "requires_safety_checker": False,
        }

        # Try fp16 safetensors variant first for smaller download & faster load on 4GB VRAM
        pipe = None
        if self.cuda_available:
            try:
                pipe = StableDiffusionPipeline.from_pretrained(
                    repo_id,
                    variant="fp16",
                    use_safetensors=True,
                    **load_kwargs,
                )
            except Exception as first_err:
                logger.info("fp16 safetensors variant unavailable (%s); trying standard weights", first_err)

        if pipe is None:
            try:
                pipe = StableDiffusionPipeline.from_pretrained(
                    repo_id,
                    use_safetensors=True,
                    **load_kwargs,
                )
            except Exception:
                pipe = StableDiffusionPipeline.from_pretrained(repo_id, **load_kwargs)

        self._apply_memory_optimizations(pipe, sequential=False)
        self._txt2img_pipe = pipe
        # Share UNet, VAE, and CLIP text encoder with img2img pipeline — zero extra VRAM!
        self._img2img_pipe = StableDiffusionImg2ImgPipeline.from_pipe(pipe)
        self._loaded_model_id = resolved_id
        self._loaded_repo_id = repo_id
        self._current_scheduler_id = None

        logger.info("Model %s loaded successfully.", resolved_id)
        return meta

    def preload_model(self, model_id: str) -> Dict[str, Any]:
        """Thread-safe model preload endpoint."""
        with self._lock:
            self._is_busy = True
            try:
                meta = self.load_model(model_id)
                return meta
            finally:
                self._is_busy = False
                self._active_job_status = None

    def _build_step_callback(
        self,
        job_id: str,
        image_index: int,
        num_images: int,
        total_steps: int,
        start_time: float,
    ):
        """Create a diffusers callback_on_step_end handler that updates progress & supports cancellation."""

        def callback(pipe: Any, step: int, timestep: Any, callback_kwargs: Dict[str, Any]):
            if self.progress.is_cancelled(job_id):
                pipe._interrupt = True
                raise InterruptedError("Generation cancelled by user.")

            completed_steps = step + 1
            overall_steps = max(1, num_images * total_steps)
            done_overall = image_index * total_steps + completed_steps
            pct = min(98, max(8, int(round((done_overall / overall_steps) * 92)) + 6))
            elapsed = round(time.perf_counter() - start_time, 1)

            self.progress.update(
                job_id,
                status="generating",
                stage=f"Denoising image {image_index + 1}/{num_images} · step {completed_steps}/{total_steps}",
                step=completed_steps,
                total_steps=total_steps,
                image_index=image_index + 1,
                num_images=num_images,
                percent=pct,
                elapsed_sec=elapsed,
            )
            return callback_kwargs

        return callback

    def generate_txt2img(
        self,
        *,
        job_id: str,
        prompt: str,
        negative_prompt: str,
        model_id: str,
        style_id: str,
        scheduler: str,
        width: int,
        height: int,
        steps: int,
        guidance_scale: float,
        seed: Optional[int],
        num_images: int = 1,
    ) -> List[Dict[str, Any]]:
        """Run Text-to-Image generation and return PIL images + per-image telemetry."""
        start_total = time.perf_counter()
        self.progress.clear_cancel(job_id)
        self.progress.update(
            job_id,
            status="queued",
            stage="Waiting for GPU lock...",
            step=0,
            total_steps=steps,
            image_index=0,
            num_images=num_images,
            percent=2,
            elapsed_sec=0.0,
            error=None,
        )

        with self._lock:
            self._is_busy = True
            self._active_job_status = f"Generating txt2img ({model_id})"
            try:
                meta = self.load_model(model_id, job_id=job_id)
                self._configure_scheduler(self._txt2img_pipe, scheduler)

                supports_neg = bool(meta.get("supports_negative_prompt", True))
                effective_prompt, effective_negative = apply_style_preset(
                    prompt, negative_prompt, style_id, supports_negative=supports_neg
                )

                # Clamp SD-Turbo guidance if needed
                effective_cfg = guidance_scale
                if model_id == "sd-turbo" and guidance_scale > 2.0:
                    effective_cfg = 0.0

                base_seed = seed if seed is not None else random.randint(0, 2_147_483_647)
                results: List[Dict[str, Any]] = []

                # Generate images sequentially so peak VRAM stays identical regardless of batch size
                for idx in range(num_images):
                    if self.progress.is_cancelled(job_id):
                        raise InterruptedError("Generation cancelled by user.")

                    img_seed = (base_seed + idx) % 2_147_483_647
                    img_start = time.perf_counter()

                    if self.cuda_available:
                        torch.cuda.reset_peak_memory_stats(0)

                    self.progress.update(
                        job_id,
                        status="generating",
                        stage=f"Denoising image {idx + 1}/{num_images} · step 0/{steps}",
                        step=0,
                        total_steps=steps,
                        image_index=idx + 1,
                        num_images=num_images,
                        percent=max(8, int((idx / max(1, num_images)) * 90) + 6),
                        elapsed_sec=round(time.perf_counter() - start_total, 1),
                    )

                    generator = torch.Generator(device="cpu").manual_seed(img_seed)
                    call_kwargs: Dict[str, Any] = {
                        "prompt": effective_prompt,
                        "width": width,
                        "height": height,
                        "num_inference_steps": steps,
                        "guidance_scale": effective_cfg,
                        "generator": generator,
                        "callback_on_step_end": self._build_step_callback(
                            job_id, idx, num_images, steps, start_total
                        ),
                    }
                    if supports_neg and effective_negative:
                        call_kwargs["negative_prompt"] = effective_negative

                    try:
                        with torch.inference_mode():
                            output = self._txt2img_pipe(**call_kwargs)
                    except torch.cuda.OutOfMemoryError:
                        logger.warning("CUDA OOM encountered — retrying with sequential CPU offload")
                        torch.cuda.empty_cache()
                        self._apply_memory_optimizations(self._txt2img_pipe, sequential=True)
                        with torch.inference_mode():
                            output = self._txt2img_pipe(**call_kwargs)

                    image = output.images[0]
                    elapsed_img = time.perf_counter() - img_start
                    peak_vram_mb = (
                        torch.cuda.max_memory_allocated(0) / (1024**2)
                        if self.cuda_available
                        else None
                    )

                    if self.cuda_available:
                        torch.cuda.empty_cache()

                    results.append(
                        {
                            "image": image,
                            "effective_prompt": effective_prompt,
                            "effective_negative": effective_negative,
                            "model_id": meta["id"],
                            "model_name": meta["name"],
                            "seed": img_seed,
                            "guidance_scale": effective_cfg,
                            "generation_time_sec": elapsed_img,
                            "peak_vram_mb": peak_vram_mb,
                            "device": self.device_name,
                        }
                    )

                self.progress.update(
                    job_id,
                    status="completed",
                    stage="Completed",
                    step=steps,
                    total_steps=steps,
                    percent=100,
                    elapsed_sec=round(time.perf_counter() - start_total, 1),
                )
                return results
            except InterruptedError as exc:
                self.progress.update(
                    job_id,
                    status="cancelled",
                    stage="Cancelled",
                    error=str(exc),
                    elapsed_sec=round(time.perf_counter() - start_total, 1),
                )
                raise
            except Exception as exc:
                logger.exception("Generation failed for job %s", job_id)
                self.progress.update(
                    job_id,
                    status="error",
                    stage="Error",
                    error=str(exc),
                    elapsed_sec=round(time.perf_counter() - start_total, 1),
                )
                raise
            finally:
                self._is_busy = False
                self._active_job_status = None
                if self.cuda_available and torch is not None and torch.cuda.is_available():
                    torch.cuda.empty_cache()

    def generate_img2img(
        self,
        *,
        job_id: str,
        init_image: Image.Image,
        prompt: str,
        negative_prompt: str,
        model_id: str,
        style_id: str,
        scheduler: str,
        width: int,
        height: int,
        steps: int,
        guidance_scale: float,
        strength: float,
        seed: Optional[int],
        num_images: int = 1,
    ) -> Tuple[Image.Image, List[Dict[str, Any]]]:
        """Run Image-to-Image diffusion using the shared img2img pipeline."""
        start_total = time.perf_counter()
        self.progress.clear_cancel(job_id)

        # Normalize and resize source image cleanly preserving aspect ratio via center crop
        prepared_image = ImageOps.fit(
            init_image.convert("RGB"),
            (width, height),
            method=Image.Resampling.LANCZOS,
        )

        # Effective denoising steps for img2img is int(steps * strength), ensure >= 1
        effective_steps = max(1, int(steps * strength))
        if model_id == "sd-turbo" and effective_steps < 2:
            steps = max(steps, int(round(2 / max(0.2, strength))))
            effective_steps = max(1, int(steps * strength))

        self.progress.update(
            job_id,
            status="queued",
            stage="Waiting for GPU lock...",
            step=0,
            total_steps=effective_steps,
            image_index=0,
            num_images=num_images,
            percent=2,
            elapsed_sec=0.0,
            error=None,
        )

        with self._lock:
            self._is_busy = True
            self._active_job_status = f"Generating img2img ({model_id})"
            try:
                meta = self.load_model(model_id, job_id=job_id)
                self._configure_scheduler(self._txt2img_pipe, scheduler)
                self._img2img_pipe.scheduler = self._txt2img_pipe.scheduler

                supports_neg = bool(meta.get("supports_negative_prompt", True))
                effective_prompt, effective_negative = apply_style_preset(
                    prompt, negative_prompt, style_id, supports_negative=supports_neg
                )
                effective_cfg = 0.0 if (model_id == "sd-turbo" and guidance_scale > 2.0) else guidance_scale
                base_seed = seed if seed is not None else random.randint(0, 2_147_483_647)

                results: List[Dict[str, Any]] = []
                for idx in range(num_images):
                    if self.progress.is_cancelled(job_id):
                        raise InterruptedError("Generation cancelled by user.")

                    img_seed = (base_seed + idx) % 2_147_483_647
                    img_start = time.perf_counter()
                    if self.cuda_available:
                        torch.cuda.reset_peak_memory_stats(0)

                    generator = torch.Generator(device="cpu").manual_seed(img_seed)
                    call_kwargs: Dict[str, Any] = {
                        "prompt": effective_prompt,
                        "image": prepared_image,
                        "strength": strength,
                        "num_inference_steps": steps,
                        "guidance_scale": effective_cfg,
                        "generator": generator,
                        "callback_on_step_end": self._build_step_callback(
                            job_id, idx, num_images, effective_steps, start_total
                        ),
                    }
                    if supports_neg and effective_negative:
                        call_kwargs["negative_prompt"] = effective_negative

                    try:
                        with torch.inference_mode():
                            output = self._img2img_pipe(**call_kwargs)
                    except torch.cuda.OutOfMemoryError:
                        logger.warning("CUDA OOM in img2img — retrying with sequential CPU offload")
                        torch.cuda.empty_cache()
                        self._apply_memory_optimizations(self._txt2img_pipe, sequential=True)
                        self._img2img_pipe = StableDiffusionImg2ImgPipeline.from_pipe(self._txt2img_pipe)
                        with torch.inference_mode():
                            output = self._img2img_pipe(**call_kwargs)

                    image = output.images[0]
                    elapsed_img = time.perf_counter() - img_start
                    peak_vram_mb = (
                        torch.cuda.max_memory_allocated(0) / (1024**2)
                        if self.cuda_available
                        else None
                    )
                    if self.cuda_available:
                        torch.cuda.empty_cache()

                    results.append(
                        {
                            "image": image,
                            "effective_prompt": effective_prompt,
                            "effective_negative": effective_negative,
                            "model_id": meta["id"],
                            "model_name": meta["name"],
                            "seed": img_seed,
                            "guidance_scale": effective_cfg,
                            "generation_time_sec": elapsed_img,
                            "peak_vram_mb": peak_vram_mb,
                            "device": self.device_name,
                        }
                    )

                self.progress.update(
                    job_id,
                    status="completed",
                    stage="Completed",
                    step=effective_steps,
                    total_steps=effective_steps,
                    percent=100,
                    elapsed_sec=round(time.perf_counter() - start_total, 1),
                )
                return prepared_image, results
            except InterruptedError as exc:
                self.progress.update(
                    job_id,
                    status="cancelled",
                    stage="Cancelled",
                    error=str(exc),
                    elapsed_sec=round(time.perf_counter() - start_total, 1),
                )
                raise
            except Exception as exc:
                logger.exception("Img2Img generation failed for job %s", job_id)
                self.progress.update(
                    job_id,
                    status="error",
                    stage="Error",
                    error=str(exc),
                    elapsed_sec=round(time.perf_counter() - start_total, 1),
                )
                raise
            finally:
                self._is_busy = False
                self._active_job_status = None
                if self.cuda_available and torch is not None and torch.cuda.is_available():
                    torch.cuda.empty_cache()
