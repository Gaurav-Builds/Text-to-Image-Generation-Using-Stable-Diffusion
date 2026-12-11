"""Application configuration, directory paths, and 4GB VRAM model catalog."""

from pathlib import Path
from typing import Dict, Any

BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUTS_DIR = BASE_DIR / "outputs"
UPLOADS_DIR = OUTPUTS_DIR / "uploads"
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "history.db"

for _dir in (OUTPUTS_DIR, UPLOADS_DIR, DATA_DIR):
    _dir.mkdir(parents=True, exist_ok=True)

# Models curated to run reliably on a 4GB VRAM GPU (e.g. RTX 3050 Laptop)
# using FP16 + attention/VAE slicing + model CPU offload.
MODEL_CATALOG: Dict[str, Dict[str, Any]] = {
    "sd-1.5": {
        "id": "sd-1.5",
        "repo_id": "stable-diffusion-v1-5/stable-diffusion-v1-5",
        "name": "Stable Diffusion v1.5",
        "tag": "Balanced · Best Quality/Control",
        "description": "Versatile industry-standard latent diffusion model. Supports negative prompts, CFG guidance, and all schedulers cleanly on 4 GB VRAM.",
        "default_steps": 25,
        "min_steps": 5,
        "max_steps": 60,
        "default_cfg": 7.5,
        "min_cfg": 1.0,
        "max_cfg": 15.0,
        "default_width": 512,
        "default_height": 512,
        "max_dimension": 768,
        "supports_negative_prompt": True,
        "vram_estimate_gb": 2.6,
        "recommended_scheduler": "dpmpp_2m_karras",
    },
    "sd-turbo": {
        "id": "sd-turbo",
        "repo_id": "stabilityai/sd-turbo",
        "name": "SD-Turbo (Fast)",
        "tag": "Ultra-Fast · 1–4 Steps",
        "description": "Adversarial Diffusion Distillation model for near real-time 512×512 generation in 2–4 steps. Ideal for rapid prototyping on RTX 3050.",
        "default_steps": 4,
        "min_steps": 1,
        "max_steps": 8,
        "default_cfg": 0.0,
        "min_cfg": 0.0,
        "max_cfg": 2.0,
        "default_width": 512,
        "default_height": 512,
        "max_dimension": 640,
        "supports_negative_prompt": False,
        "vram_estimate_gb": 2.2,
        "recommended_scheduler": "euler_a",
    },
    "dreamshaper-8": {
        "id": "dreamshaper-8",
        "repo_id": "Lykon/dreamshaper-8",
        "name": "DreamShaper 8",
        "tag": "Photoreal & Art",
        "description": "High-aesthetic SD 1.5 community fine-tune producing rich lighting, cinematic portraits, and detailed illustrations on 4 GB VRAM.",
        "default_steps": 25,
        "min_steps": 8,
        "max_steps": 60,
        "default_cfg": 7.0,
        "min_cfg": 1.0,
        "max_cfg": 15.0,
        "default_width": 512,
        "default_height": 512,
        "max_dimension": 768,
        "supports_negative_prompt": True,
        "vram_estimate_gb": 2.6,
        "recommended_scheduler": "dpmpp_2m_karras",
    },
    "openjourney-v4": {
        "id": "openjourney-v4",
        "repo_id": "prompthero/openjourney-v4",
        "name": "OpenJourney v4",
        "tag": "Stylized Concept Art",
        "description": "Fine-tuned on stylized digital artwork for vivid concept art, fantasy environments, and dramatic lighting.",
        "default_steps": 25,
        "min_steps": 8,
        "max_steps": 60,
        "default_cfg": 7.5,
        "min_cfg": 1.0,
        "max_cfg": 15.0,
        "default_width": 512,
        "default_height": 512,
        "max_dimension": 768,
        "supports_negative_prompt": True,
        "vram_estimate_gb": 2.6,
        "recommended_scheduler": "dpmpp_2m_karras",
    },
}

DEFAULT_MODEL_ID = "sd-1.5"

SCHEDULERS = [
    {
        "id": "dpmpp_2m_karras",
        "name": "DPM++ 2M Karras",
        "description": "Fast convergence and crisp details in 20–30 steps (Recommended).",
    },
    {
        "id": "euler_a",
        "name": "Euler Ancestral (Euler a)",
        "description": "Creative, organic textures; ideal for artistic prompts and SD-Turbo.",
    },
    {
        "id": "euler",
        "name": "Euler Discrete",
        "description": "Clean deterministic sampler with smooth gradients.",
    },
    {
        "id": "ddim",
        "name": "DDIM",
        "description": "Classic deterministic denoising implicit sampler.",
    },
    {
        "id": "unipc",
        "name": "UniPC Multistep",
        "description": "High-order multistep predictor-corrector for fast 15–20 step runs.",
    },
    {
        "id": "pndm",
        "name": "PNDM",
        "description": "Original Stable Diffusion pseudo-numerical linear multistep sampler.",
    },
]

# Aspect ratios tuned for SD 1.5 / 4GB VRAM (multiples of 8)
ASPECT_RATIOS = [
    {"id": "1:1", "label": "1:1 Square", "width": 512, "height": 512},
    {"id": "4:3", "label": "4:3 Classic", "width": 576, "height": 448},
    {"id": "3:4", "label": "3:4 Portrait", "width": 448, "height": 576},
    {"id": "16:9", "label": "16:9 Widescreen", "width": 640, "height": 384},
    {"id": "9:16", "label": "9:16 Vertical", "width": 384, "height": 640},
    {"id": "3:2", "label": "3:2 Photo", "width": 640, "height": 448},
]

# VRAM threshold (GB) below which model CPU offloading + VAE tiling are forced on
LOW_VRAM_THRESHOLD_GB = 6.0
