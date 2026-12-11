<div align="center">

# ✨ DiffuStudio — Text-to-Image Generation Using Stable Diffusion

**A full-stack Generative AI studio for Text-to-Image & Image-to-Image synthesis — engineered for 4 GB VRAM local NVIDIA GPUs and 24/7 Vercel Cloud inference.**

<p>
  <a href="https://diffustudio-ai.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-diffustudio--ai.vercel.app-6366f1?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" /></a>
  <a href="https://buildswithgaurav.vercel.app"><img src="https://img.shields.io/badge/Portfolio-buildswithgaurav.vercel.app-e50914?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Portfolio" /></a>
  <a href="ARCHITECTURE.md"><img src="https://img.shields.io/badge/Docs-Architecture%20Deep%20Dive-10b981?style=for-the-badge&logo=bookstack&logoColor=white" alt="Architecture" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Python-3.12%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/PyTorch-CUDA%2012.6-EE4C2C?style=flat-square&logo=pytorch&logoColor=white" alt="PyTorch" />
  <img src="https://img.shields.io/badge/Hugging%20Face-Diffusers-FFD21E?style=flat-square&logo=huggingface&logoColor=black" alt="Diffusers" />
  <img src="https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-18%20%2B%20Vite-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React + Vite" />
  <img src="https://img.shields.io/badge/SQLite-Metadata%20Store-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite" />
</p>

[Live Studio](https://diffustudio-ai.vercel.app) · [System Architecture](ARCHITECTURE.md) · [Quick Start](#-quick-start-local-gpu) · [API Reference](#-api-reference) · [Evaluation Benchmark](#-model-evaluation--clip-benchmarking)

</div>

---

## 📌 Overview

**DiffuStudio** is a production-styled **Latent Diffusion** web application built to make Stable Diffusion practical, reproducible, and fast — even on entry-level **4 GB VRAM laptop GPUs** (verified on an **NVIDIA GeForce RTX 3050 Laptop GPU**), while also deploying seamlessly to **Vercel** with **Hugging Face Cloud Inference** for 24/7 public access.

Instead of a bare notebook script, DiffuStudio delivers a complete end-to-end engineering system:
- **Dual Compute Architecture:** Auto-detects **Local CUDA GPU (FastAPI + Diffusers)** vs **Vercel Cloud Serverless (Hugging Face Inference API)** from the same React frontend.
- **4 GB VRAM Engineering:** Combines FP16 half-precision, model CPU offloading, attention slicing, VAE slicing/tiling, shared `txt2img`/`img2img` pipeline weights, and automatic OOM fallback.
- **Reproducible Creative Workflow:** Every render tracks prompt, style template, negative prompt, seed, scheduler, CFG, steps, latency, and peak VRAM — indexed in SQLite and embedded directly into downloaded PNG `tEXt` metadata chunks.
- **Quantitative Evaluation Suite:** Ships with `evaluation/benchmark_models.py` to benchmark checkpoints on **CLIP Text-Image Alignment Score**, **Latency**, **Steps/sec**, **Peak VRAM**, and **Visual Comparison Grids**.

---

## ✨ Key Features

| Capability | Details |
| :--- | :--- |
| **🎨 Text-to-Image (`txt2img`)** | Generate 1–4 images from natural-language prompts with configurable resolution, steps, CFG scale, seed locking, and 6 noise schedulers (`DPM++ 2M Karras`, `Euler a`, `Euler`, `DDIM`, `UniPC`, `PNDM`). |
| **🖼️ Image-to-Image (`img2img`)** | Drag-and-drop any PNG/JPG/WEBP (or send a generated render straight to Img2Img), adjust **Denoising Strength** (`0.15`–`0.95`), and inspect results with an interactive **Before / After comparison toggle**. |
| **✨ Style Presets & Prompt Enhancer** | 10 curated style presets (*Photorealistic, Cinematic Film, Anime, Cyberpunk Neon, Classic Oil Painting, Watercolor, 3D Octane, Fantasy Concept Art, Minimalist Editorial, Raw*), 5 one-click **Negative Prompt Guards**, inspiration prompts, and deterministic prompt enrichment. |
| **⚡ Live SSE Progress & Cancellation** | Streams step-by-step denoising progress (`step / total`, `%`, elapsed timer) over **Server-Sent Events** (`/api/progress/{job_id}`) with clean mid-generation cancellation (`pipe._interrupt`). |
| **🗂️ Gallery & Embedded PNG Recipes** | Searchable, filterable history gallery (by text, mode, model, favorites) with full-resolution metadata lightbox, one-click **Reuse Settings**, and PNG downloads carrying JSON recipes in `tEXt` headers. |
| **📊 Academic Benchmark Suite** | Automated cross-model evaluation script computing **CLIP Score** (`openai/clip-vit-base-patch32`), **Latency**, **Peak VRAM**, **Laplacian Sharpness**, Markdown/JSON reports, and labelled comparison contact sheets. |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Client["React + Vite AI Studio"]
        Controls["Prompt Studio, Style Presets,\nImg2Img Uploader & Parameters"]
        Canvas["Live Canvas Stage,\nSSE Progress & Split Compare"]
        Gallery["Searchable Gallery &\nMetadata Inspector"]
    end

    subgraph Local["Local GPU Backend (FastAPI · Port 8000)"]
        API["REST API + SSE Stream"]
        Engine["StableDiffusionEngine\n(FP16 · CPU Offload · Slicing)"]
        Store["SQLite History +\nPNG tEXt Embedding"]
    end

    subgraph Cloud["Vercel Cloud Mode (Serverless API)"]
        Fn["Vercel Node.js Functions\n(/api/generate, /api/img2img)"]
        HF["Hugging Face Cloud GPUs\n(SDXL · FLUX.1 · SD 3.5)"]
    end

    Controls --> API
    Controls -.->|"Deployed on Vercel"| Fn
    API <--> Engine
    Engine --> Store
    Engine -->|"Step Callbacks (SSE)"| Canvas
    Fn <--> HF
    Store --> Gallery
```

> 📖 For the mathematical breakdown of Latent Diffusion, Classifier-Free Guidance (CFG), SDEdit Img2Img, and memory optimization trade-offs, see **[ARCHITECTURE.md](ARCHITECTURE.md)**.

---

## 🧠 Supported Models (Local 4 GB GPU & Cloud)

### Local RTX 3050 (4 GB VRAM) Catalog
| Model | Checkpoint | Default Steps / CFG | Best For |
| :--- | :--- | :---: | :--- |
| **SD-Turbo (Fast)** | `stabilityai/sd-turbo` | `4 steps` · `CFG 0.0` | Ultra-fast prototyping (~6.9s on RTX 3050) |
| **Stable Diffusion v1.5** | `stable-diffusion-v1-5/stable-diffusion-v1-5` | `25 steps` · `CFG 7.5` | Balanced quality, negative prompts & full control |
| **DreamShaper 8** | `Lykon/dreamshaper-8` | `25 steps` · `CFG 7.0` | Photorealism, cinematic portraits & digital art |
| **OpenJourney v4** | `prompthero/openjourney-v4` | `25 steps` · `CFG 7.5` | Stylized concept art & dramatic lighting |

### Published Vercel Cloud Catalog ([diffustudio-ai.vercel.app](https://diffustudio-ai.vercel.app))
| Model | Checkpoint | Default Steps / CFG |
| :--- | :--- | :---: |
| **Stable Diffusion XL 1.0** | `stabilityai/stable-diffusion-xl-base-1.0` | `25 steps` · `CFG 7.5` |
| **FLUX.1 Schnell (Fast)** | `black-forest-labs/FLUX.1-schnell` | `4 steps` · `CFG 0.0` |
| **Stable Diffusion 3.5 Large** | `stabilityai/stable-diffusion-3.5-large` | `28 steps` · `CFG 7.0` |
| **Stable Diffusion v1.5** | `stable-diffusion-v1-5/stable-diffusion-v1-5` | `25 steps` · `CFG 7.5` |

---

## ⚙️ Verified 4 GB VRAM Performance & Optimizations

Tested locally on **NVIDIA GeForce RTX 3050 Laptop GPU (4.0 GB VRAM, CUDA 12.6, PyTorch 2.14.1+cu126)**:

| Metric | Measured Result (`sd-turbo`, `512×512`, `4 steps`) |
| :--- | :--- |
| **Inference Latency** | **6.93 seconds / image** |
| **Peak Allocated GPU VRAM** | **3.56 GB / 4.00 GB** (zero OOM) |
| **Low-VRAM Optimizations Active** | FP16 weights · `enable_model_cpu_offload()` · `enable_attention_slicing("auto")` · `enable_vae_slicing()` · `enable_vae_tiling()` · Shared `from_pipe()` weights |

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, Lucide Icons, Custom Glassmorphic Dark CSS, EventSource (SSE) |
| **Local AI Backend** | FastAPI, Uvicorn, PyTorch (CUDA 12.6), Hugging Face Diffusers, Transformers, Accelerate, Safetensors, Pillow |
| **Cloud Deployment** | Vercel Vite Hosting + Vercel Node.js 22 Serverless Functions + Hugging Face Inference Router |
| **Persistence** | SQLite3 (`backend/data/history.db`), PNG `PngInfo` `tEXt` chunks, Browser `localStorage` (Cloud mode) |
| **Evaluation & Metrics** | Python CLI, CLIP (`openai/clip-vit-base-patch32`), NumPy, SciPy, Pillow Contact-Sheet Renderer |

---

## 📂 Project Structure

```text
Text-to-Image-Generation-Using-Stable-Diffusion/
├── backend/
│   ├── main.py                      # FastAPI app, CORS, static mounts & built UI serving
│   ├── requirements.txt             # Python API & Diffusers dependencies
│   └── app/
│       ├── config.py                # 4GB VRAM model catalog, schedulers & aspect ratios
│       ├── presets.py               # 10 style presets, 5 negative templates & prompt enhancer
│       ├── schemas.py               # Pydantic v2 request/response schemas
│       ├── sd_engine.py             # Local CUDA Stable Diffusion txt2img/img2img engine
│       ├── storage.py               # Thread-safe SQLite store + PNG metadata embedding
│       └── routes.py                # REST API endpoints + SSE progress streaming
├── frontend/
│   ├── vercel.json                  # Vercel framework, 60s function timeout & SPA rewrites
│   ├── vite.config.js               # Dev server proxy to FastAPI backend
│   ├── api/                         # Vercel Serverless Cloud API (Hugging Face Inference)
│   │   ├── _shared.js               # Cloud model catalog, presets & token resolver
│   │   ├── health.js                # Cloud compute telemetry endpoint
│   │   ├── config.js                # Cloud studio configuration endpoint
│   │   ├── generate.js              # Cloud txt2img endpoint
│   │   ├── img2img.js               # Cloud img2img endpoint
│   │   └── prompt/enhance.js        # Serverless prompt enhancer
│   └── src/
│       ├── App.jsx                  # Dual-mode Studio (auto-detects Local GPU vs Cloud)
│       ├── api/client.js            # Fetch, SSE & localStorage gallery client
│       └── components/              # Header, PromptPanel, Img2ImgUploader, ParametersPanel,
│                                    # CanvasStage, GalleryView, ImageDetailModal, ArchitectureView
├── evaluation/
│   ├── benchmark_models.py          # Cross-model Latency, VRAM, CLIP Score & Grid benchmark
│   └── prompts_sample.json          # Diverse reproducible prompt set
├── ARCHITECTURE.md                  # Deep-dive Latent Diffusion & engineering documentation
├── start.ps1                        # One-click Windows launcher for backend + frontend
└── README.md
```

---

## 🚀 Quick Start (Local GPU)

### 1. Clone the Repository
```bash
git clone https://github.com/Gaurav-Builds/Text-to-Image-Generation-Using-Stable-Diffusion.git
cd Text-to-Image-Generation-Using-Stable-Diffusion
```

### 2. Set Up Backend & CUDA PyTorch (Windows PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install PyTorch with CUDA 12.6 for NVIDIA GPUs
python -m pip install torch --index-url https://download.pytorch.org/whl/cu126

# Install FastAPI, Diffusers, Transformers, Accelerate & Pillow
python -m pip install -r requirements.txt
```

Verify GPU detection:
```powershell
python -c "import torch; print('CUDA:', torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')"
```

### 3. Install Frontend Dependencies
```powershell
cd ..\frontend
npm install
```

### 4. Launch DiffuStudio
**Option A — One-Click Windows Launcher:**
```powershell
cd ..
.\start.ps1
```

**Option B — Manual Two-Terminal Launch:**
```powershell
# Terminal 1 — FastAPI Backend (http://127.0.0.1:8000)
.\backend\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000

# Terminal 2 — React + Vite Studio (http://127.0.0.1:5173)
npm --prefix frontend run dev
```

Open **http://127.0.0.1:5173** for the Studio UI, or **http://127.0.0.1:8000/docs** for interactive Swagger API docs.

> **Notes:**
> - The first run downloads the selected model's FP16 safetensors weights (~2–4 GB) over standard HTTPS (`HF_HUB_DISABLE_XET=1` is enabled automatically for reliable downloads across restricted networks).
> - `backend/requirements.txt` pins `regex==2025.11.3` to avoid Windows Smart App Control false blocks (`WinError 4551`) on newly published `.pyd` wheels.

---

## ☁️ Using the Live Cloud Demo

Visit **[https://diffustudio-ai.vercel.app](https://diffustudio-ai.vercel.app)** to try DiffuStudio directly in your browser without a local GPU:

1. Create a free Hugging Face Access Token at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens) with **"Make calls to Inference Providers"** enabled.
2. Paste your `hf_...` token into the **Hugging Face Cloud Inference Token** bar at the top of the studio (stored privately in your browser's `localStorage`), or configure `HF_TOKEN` in Vercel Project Settings for site-wide access.
3. Choose **FLUX.1 Schnell (Fast)** or **Stable Diffusion XL 1.0**, pick a style preset, and click **Generate Image**.

---

## 📡 API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Hardware & runtime telemetry (GPU name, VRAM usage, low-VRAM flag, loaded model) |
| `GET` | `/api/config` | Model catalog, schedulers, aspect ratios, 10 style presets, negative templates |
| `POST` | `/api/generate` | Text-to-Image generation (`prompt`, `negative_prompt`, `model_id`, `style_id`, `seed`, `steps`, `guidance_scale`) |
| `POST` | `/api/img2img` | Image-to-Image transformation with denoising `strength` |
| `GET` | `/api/progress/{job_id}` | Server-Sent Events (SSE) real-time denoising step stream (Local GPU mode) |
| `POST` | `/api/jobs/{job_id}/cancel` | Interrupt active denoising cleanly |
| `POST` | `/api/prompt/enhance` | Enrich prompt with composition, lighting, and texture cues |
| `POST` | `/api/models/load` · `/unload` | Preload a checkpoint or immediately free GPU VRAM |
| `GET` | `/api/history` | Search & filter saved generations (`search`, `mode`, `model_id`, `favorites_only`) |
| `PATCH` | `/api/history/{id}/favorite` | Bookmark or unbookmark a render |
| `GET` | `/api/history/{id}/download` | Download PNG with embedded generation metadata |
| `DELETE` | `/api/history/{id}` | Delete history record and image file |

---

## 📊 Model Evaluation & CLIP Benchmarking

Run controlled cross-model benchmarks across identical seeds and prompts:

```powershell
.\backend\.venv\Scripts\python.exe evaluation\benchmark_models.py --models sd-turbo sd-1.5 --num-prompts 4
```

Outputs saved to `evaluation/results/<timestamp>/`:
- `benchmark_report.md` — Formatted Markdown table (**Load Time**, **Mean Latency**, **Steps/sec**, **Peak VRAM**, **CLIP Score**, **Sharpness**)
- `benchmark_results.json` — Complete per-prompt and aggregate metrics
- `comparison_grid.png` — Side-by-side labelled visual comparison matrix across prompts and models

---

## 👤 Author

**Gaurav Kumar** (`@Gaurav-Builds`)  
*Junior Developer · Aspiring Data Science, DevOps & Cloud, AI Prompt Engineer*

- 🌐 **Portfolio:** [buildswithgaurav.vercel.app](https://buildswithgaurav.vercel.app)
- 💼 **LinkedIn:** [linkedin.com/in/gaurav-kumar-2688771b3](https://www.linkedin.com/in/gaurav-kumar-2688771b3)
- 🐙 **GitHub:** [github.com/Gaurav-Builds](https://github.com/Gaurav-Builds)
- 🚀 **Live App:** [diffustudio-ai.vercel.app](https://diffustudio-ai.vercel.app)
