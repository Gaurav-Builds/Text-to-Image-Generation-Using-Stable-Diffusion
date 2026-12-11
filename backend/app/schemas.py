"""Pydantic v2 request and response schemas for the Stable Diffusion API."""

from typing import List, Optional, Literal, Dict, Any
from pydantic import BaseModel, Field, field_validator


class GenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=1200)
    negative_prompt: str = Field(default="", max_length=1200)
    model_id: str = Field(default="sd-1.5")
    style_id: str = Field(default="none")
    scheduler: str = Field(default="dpmpp_2m_karras")
    width: int = Field(default=512, ge=256, le=768)
    height: int = Field(default=512, ge=256, le=768)
    steps: int = Field(default=25, ge=1, le=60)
    guidance_scale: float = Field(default=7.5, ge=0.0, le=20.0)
    seed: Optional[int] = Field(default=None, ge=0, le=2_147_483_647)
    num_images: int = Field(default=1, ge=1, le=4)
    job_id: Optional[str] = Field(default=None)

    @field_validator("width", "height")
    @classmethod
    def ensure_multiple_of_8(cls, v: int) -> int:
        return max(256, (v // 8) * 8)


class EnhancePromptRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=1200)
    style_id: Optional[str] = None


class EnhancePromptResponse(BaseModel):
    original_prompt: str
    enhanced_prompt: str


class GeneratedImageRecord(BaseModel):
    id: str
    filename: str
    image_url: str
    mode: Literal["txt2img", "img2img"]
    prompt: str
    effective_prompt: str
    negative_prompt: str
    model_id: str
    model_name: str
    style_id: str
    scheduler: str
    width: int
    height: int
    steps: int
    guidance_scale: float
    seed: int
    strength: Optional[float] = None
    source_image_url: Optional[str] = None
    generation_time_sec: float
    peak_vram_mb: Optional[float] = None
    device: str
    favorite: bool = False
    created_at: str


class GenerateResponse(BaseModel):
    job_id: str
    images: List[GeneratedImageRecord]
    total_time_sec: float


class SystemHealthResponse(BaseModel):
    status: str
    torch_installed: bool
    diffusers_installed: bool
    cuda_available: bool
    device_name: str
    vram_total_gb: float
    vram_allocated_gb: float
    vram_reserved_gb: float
    low_vram_mode: bool
    loaded_model_id: Optional[str]
    loaded_model_name: Optional[str]
    is_busy: bool
    active_job_status: Optional[str]
    history_count: int


class FavoriteUpdateRequest(BaseModel):
    favorite: bool


class ModelLoadRequest(BaseModel):
    model_id: str


class ConfigResponse(BaseModel):
    models: List[Dict[str, Any]]
    schedulers: List[Dict[str, Any]]
    aspect_ratios: List[Dict[str, Any]]
    style_presets: List[Dict[str, Any]]
    negative_templates: List[Dict[str, str]]
    sample_prompts: List[Dict[str, str]]
    default_model_id: str
