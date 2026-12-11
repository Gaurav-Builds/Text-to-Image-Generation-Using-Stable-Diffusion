# System Architecture & Technical Documentation

This document details the theoretical foundation, software architecture, and 4 GB VRAM memory-engineering techniques behind **DiffuStudio — Text-to-Image Generation Using Stable Diffusion**.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Frontend["React + Vite AI Studio (Port 5173)"]
        UI["Studio Controls\n(Prompt, Presets, Img2Img, Params)"]
        Stage["Canvas Stage &\nBefore/After Compare"]
        Gallery["Searchable History Gallery\n& Metadata Inspector"]
    end

    subgraph Backend["FastAPI Server (Port 8000)"]
        API["REST API\n/api/generate, /api/img2img,\n/api/history, /api/config"]
        SSE["SSE Stream\n/api/progress/{job_id}"]
        Engine["StableDiffusionEngine\n(Thread-Locked GPU Worker)"]
        Store["HistoryStore\n(SQLite + PNG tEXt Chunks)"]
    end

    subgraph Models["Hugging Face Diffusers (Local GPU)"]
        CLIP["CLIP ViT-L/14\nText Encoder"]
        UNET["Latent U-Net\n+ Cross-Attention"]
        VAE["AutoencoderKL\n(VAE Encoder / Decoder)"]
    end

    UI -->|"POST JSON / Multipart"| API
    API --> Engine
    Engine -->|"Step Callbacks"| SSE
    SSE -->|"Live Step & % Events"| Stage
    Engine <--> Models
    Engine --> Store
    Store --> Gallery
    Store --> Stage
```

---

## 2. How Stable Diffusion (Latent Diffusion) Works

Unlike pixel-space diffusion models that operate directly on $512 \times 512 \times 3$ tensors, **Stable Diffusion** (Rombach et al., CVPR 2022) performs diffusion inside a perceptually equivalent **latent space** compressed by a Variational Autoencoder (VAE) with downsampling factor $f = 8$:

- **Pixel Space:** $512 \times 512 \times 3 = 786,432$ values
- **Latent Space:** $64 \times 64 \times 4 = 16,384$ values (**48× spatial compression**)

### Stage-by-Stage Pipeline

```mermaid
flowchart TD
    P["User Prompt + Style Preset\n& Negative Prompt"] --> CLIP["CLIP Text Encoder\n(77 tokens -> 768-dim embeddings)"]
    SRC["Optional Source Image\n(Img2Img Mode)"] --> VAEE["VAE Encoder + Noise Injection\n(controlled by strength s)"]
    SEED["Random / Fixed Seed"] --> NOISE["Initial Latent Noise z_T\n(64 x 64 x 4)"]

    CLIP -->|"Cross-Attention Keys/Values"| UNET["U-Net Denoiser\n(Iterative Noise Prediction)"]
    NOISE --> UNET
    VAEE --> UNET
    SCHED["Noise Scheduler\n(DPM++ 2M Karras / Euler a / UniPC)"] <--> UNET

    UNET -->|"T Denoising Steps + CFG"| Z0["Denoised Latent z_0"]
    Z0 --> VAED["VAE Decoder"]
    VAED --> IMG["RGB Image (512x512+)"]
    IMG --> META["PNG tEXt Metadata Embedding\n+ SQLite Index"]
```

### Classifier-Free Guidance (CFG)
At each denoising step $t$, the U-Net evaluates both a conditional prediction $\epsilon_\theta(z_t, c)$ (guided by your prompt) and an unconditional/negative prediction $\epsilon_\theta(z_t, c_{\text{neg}})$, combining them via the guidance scale $w$:

$$\tilde{\epsilon}_\theta(z_t, c) = \epsilon_\theta(z_t, c_{\text{neg}}) + w \cdot \left(\epsilon_\theta(z_t, c) - \epsilon_\theta(z_t, c_{\text{neg}})\right)$$

- **$w \approx 7.0\text{–}8.5$** balances prompt adherence and natural visual diversity for SD 1.5 / DreamShaper 8.
- **$w = 0.0$** is used for **SD-Turbo**, which uses Adversarial Diffusion Distillation (ADD) to synthesize coherent images in just 1–4 steps without CFG overhead.

### Image-to-Image (SDEdit)
In `img2img` mode (`backend/app/sd_engine.py`), the uploaded image is aspect-ratio center-cropped, encoded by the VAE into latent $z_0^{\text{src}}$, and perturbed with Gaussian noise up to timestep $t_{\text{start}} = \lfloor s \cdot T \rfloor$ where $s \in [0.15, 0.95]$ is the **Denoising Strength**:
- Low `strength` (`0.25–0.45`): preserves layout, colors, and structure while refining textures/lighting.
- High `strength` (`0.65–0.85`): keeps broad composition while heavily re-imagining style and details.

---

## 3. RTX 3050 (4 GB VRAM) Memory Optimizations

Standard FP32 Stable Diffusion v1.5 requires ~6–7 GB VRAM and would fail with `CUDA OutOfMemoryError` on a 4 GB laptop GPU. `backend/app/sd_engine.py` automatically detects GPUs with $\le 6\text{ GB}$ VRAM (`LOW_VRAM_THRESHOLD_GB = 6.0`) and enables five complementary optimizations:

| Optimization | Mechanism | Benefit |
| --- | --- | --- |
| **FP16 Half-Precision** | Loads `torch.float16` weights (`variant="fp16"`, `safetensors`) | Cuts parameter memory by ~50% and unlocks RTX Tensor Cores |
| **Model CPU Offloading** | `pipe.enable_model_cpu_offload()` via `accelerate` | Keeps only the active submodule (CLIP → U-Net → VAE) on GPU; peak VRAM drops to **~2.2–2.6 GB** |
| **Attention Slicing** | `pipe.enable_attention_slicing("auto")` | Splits self/cross-attention matrix multiplications into chunks to prevent activation spikes |
| **VAE Slicing & Tiling** | `pipe.enable_vae_slicing()` + `enable_vae_tiling()` | Decodes latent tiles incrementally so non-square resolutions (`640×384`, `576×448`) never OOM |
| **Shared `txt2img` / `img2img` Weights** | `StableDiffusionImg2ImgPipeline.from_pipe(pipe)` | Zero duplicated weights when switching between Text-to-Image and Image-to-Image |
| **Sequential Batching & OOM Recovery** | Generates multi-image batches sequentially and auto-falls back to `enable_sequential_cpu_offload()` on OOM | Guarantees bounded peak VRAM even for 4-image batches |

---

## 4. API & Persistence Design

- **Non-blocking Inference:** Blocking PyTorch GPU runs execute in a background worker thread (`asyncio.to_thread`) guarded by a single-GPU mutex so concurrent browser clicks queue cleanly instead of colliding in VRAM.
- **Real-Time Progress (SSE):** Diffusers' `callback_on_step_end` hook publishes step index, elapsed time, and percent progress into `JobProgressStore`, streamed to React via `GET /api/progress/{job_id}` (`text/event-stream`). Cancellation sets `pipe._interrupt = True` for clean mid-generation stops.
- **Dual Persistence:**
  1. **SQLite (`backend/data/history.db`):** Fast indexed search across prompts, models, styles, modes, seeds, latency, peak VRAM, and favorites.
  2. **Embedded PNG Chunks (`PngInfo`):** Every downloaded PNG carries its full JSON recipe inside standard `tEXt` metadata fields (`Prompt`, `NegativePrompt`, `Parameters`).

---

## 5. Evaluation Methodology (`evaluation/benchmark_models.py`)

To support quantitative analysis and academic project reports, `evaluation/benchmark_models.py` runs controlled cross-model evaluations using fixed seeds across diverse prompts and reports:
1. **Model Load Time (s)** & **Mean Generation Latency (s/image)**
2. **Throughput (denoising steps/sec)**
3. **Peak Allocated GPU VRAM (GB)** via `torch.cuda.max_memory_allocated()`
4. **CLIP Score** (`openai/clip-vit-base-patch32` normalized text-image cosine similarity $\times 100$)
5. **Visual Sharpness Proxy** (Laplacian variance)
6. **Side-by-Side Contact Sheet (`comparison_grid.png`)** + Markdown/JSON reports.
