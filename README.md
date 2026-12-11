# DiffuStudio — Text-to-Image Generation Using Stable Diffusion

> **Live Demo:** https://diffustudio-ai.vercel.app

A full-stack **Text-to-Image** and **Image-to-Image** Stable Diffusion studio built with **FastAPI**, **PyTorch + Hugging Face Diffusers**, **React + Vite**, and **Vercel Serverless Cloud Inference** — engineered to run both locally on **4 GB VRAM GPUs** (NVIDIA GeForce RTX 3050) and publicly 24/7 on Vercel with Hugging Face Cloud GPUs.

---

## Key Features

- **Local GPU Stable Diffusion Engine (4 GB VRAM Tuned)**
  - Supports **Stable Diffusion v1.5**, **SD-Turbo (1–4 step ultra-fast)**, **DreamShaper 8**, and **OpenJourney v4**
  - Automatic **FP16 half-precision**, **Model CPU Offloading**, **Attention Slicing**, **VAE Slicing/Tiling**, **shared txt2img/img2img weights**, and **CUDA OOM auto-recovery**
- **Text-to-Image & Image-to-Image Modes**
  - Upload any PNG/JPG/WEBP or send a generated render directly into **Img2Img** with adjustable **Denoising Strength** and **Before/After Side-by-Side Comparison**
- **Style Presets, Prompt Enhancer & Negative Templates**
  - 10 curated style presets (*Photorealistic, Cinematic Film, Anime, Cyberpunk Neon, Classic Oil Painting, Watercolor, 3D Octane, Fantasy Concept Art, Minimalist Editorial, Raw*)
  - One-click **Prompt Enhancer**, sample inspiration prompts, and 5 reusable **Negative Prompt Guard Templates**
- **Real-Time Generation Progress & Cancellation**
  - Live step-by-step progress bar, elapsed timer, and mid-run cancellation via **Server-Sent Events (SSE)**
- **Searchable Gallery & Embedded PNG Metadata**
  - Automatic SQLite history indexing (`prompt`, `seed`, `steps`, `CFG`, `scheduler`, `latency`, `peak VRAM`)
  - Favorites, search/filter by mode & model, one-click **Reuse Settings**, and PNG downloads with full recipe embedded in PNG `tEXt` headers
- **Academic Benchmark & Evaluation Suite**
  - `evaluation/benchmark_models.py` compares checkpoints on **Latency**, **Peak VRAM**, **CLIP Score**, and **Sharpness**, exporting a Markdown report, JSON dataset, and side-by-side visual grid

---

## Project Structure

```text
Text-to-Image Generation Using Stable Diffusion/
├── backend/
│   ├── main.py                  # FastAPI entry point & static mounts
│   ├── requirements.txt         # Python API & Diffusers dependencies
│   └── app/
│       ├── config.py            # Curated 4GB VRAM model catalog, schedulers, aspect ratios
│       ├── presets.py           # Style presets, negative templates, prompt enhancer
│       ├── schemas.py           # Pydantic v2 API models
│       ├── sd_engine.py         # Stable Diffusion txt2img/img2img engine + VRAM optimizations
│       ├── storage.py           # SQLite history store + PNG metadata embedding
│       └── routes.py            # REST endpoints + SSE progress stream
├── frontend/
│   ├── package.json
│   ├── vite.config.js           # Dev proxy to FastAPI backend
│   └── src/
│       ├── App.jsx              # Studio workbench, Gallery, Architecture tabs
│       ├── api/client.js        # Fetch & EventSource client
│       └── components/          # Header, PromptPanel, Img2ImgUploader, ParametersPanel,
│                                # CanvasStage, GalleryView, ImageDetailModal, ArchitectureView
├── evaluation/
│   ├── benchmark_models.py      # Model comparison script (CLIP, Latency, VRAM, Grid)
│   └── prompts_sample.json      # Reproducible benchmark prompts
├── ARCHITECTURE.md              # Theoretical & engineering deep dive with Mermaid diagrams
├── start.ps1                    # One-click Windows launcher for backend + frontend
└── README.md
```

---

## Setup & Installation (Windows + RTX 3050 GPU)

### 1. Create Python Virtual Environment & Install Backend Dependencies

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install PyTorch with CUDA 12.x support for NVIDIA RTX 3050 GPU
python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu126

# Install FastAPI, Diffusers, Transformers, Accelerate, Pillow
python -m pip install -r requirements.txt
```

> **Note on Python version & Windows Smart App Control:**
> - If PyTorch CUDA wheels are not yet published for your exact Python minor version, install Python 3.12 (`winget install Python.Python.3.12`) and create the venv with `py -3.12 -m venv .venv`.
> - If Windows Smart App Control blocks a freshly compiled Python extension (e.g. `WinError 4551` on `torch_python.dll` or `_regex.pyd`), either install a signed/older wheel version (e.g. `pip install regex==2024.11.6`) or adjust **Windows Security → App & browser control → Smart App Control**.

Verify GPU detection:
```powershell
python -c "import torch; print('CUDA:', torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')"
```

### 2. Install Frontend Dependencies

```powershell
cd ..\frontend
npm install
```

---

## Running the Application

### Option A: One-Click PowerShell Launcher
From the project root:
```powershell
.\start.ps1
```

### Option B: Run Backend & Frontend in Separate Terminals

**Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`):**
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**
```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser. Interactive Swagger API docs are available at **http://127.0.0.1:8000/docs**.

> **First-Time Model Download:** The first time you generate with a model (e.g., `sd-1.5` or `sd-turbo`), Hugging Face Diffusers downloads its FP16 safetensors weights (~2–4 GB) to your local cache (`~/.cache/huggingface`). Subsequent runs load quickly from disk.

---

## Running the Model Evaluation & Metrics Benchmark

Compare multiple Stable Diffusion checkpoints across identical seeds and prompts:

```powershell
# Using the backend virtual environment
.\backend\.venv\Scripts\python.exe evaluation\benchmark_models.py --models sd-turbo sd-1.5 --num-prompts 4
```

This produces a timestamped folder inside `evaluation/results/` containing:
- `benchmark_report.md` — Formatted Markdown table of Latency, Steps/sec, Peak VRAM, CLIP Score, and Sharpness
- `benchmark_results.json` — Raw per-prompt and aggregate telemetry
- `comparison_grid.png` — Side-by-side visual comparison matrix across prompts and models

---

## REST API Overview

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Hardware telemetry (GPU, VRAM usage, loaded model, dependency status) |
| `GET` | `/api/config` | Model catalog, schedulers, aspect ratios, style presets, negative templates |
| `POST` | `/api/generate` | Generate 1–4 images from text prompt (`txt2img`) |
| `POST` | `/api/img2img` | Transform an uploaded image with text guidance (`multipart/form-data`) |
| `GET` | `/api/progress/{job_id}` | Server-Sent Events (SSE) real-time denoising progress |
| `POST` | `/api/jobs/{job_id}/cancel` | Cancel an active generation cleanly |
| `POST` | `/api/prompt/enhance` | Deterministically enrich prompt with lighting/composition cues |
| `POST` | `/api/models/load` / `unload` | Preload a checkpoint or free GPU VRAM immediately |
| `GET` | `/api/history` | Search & filter saved generation history |
| `PATCH` | `/api/history/{id}/favorite` | Bookmark/unbookmark a generation |
| `GET` | `/api/history/{id}/download` | Download PNG with embedded generation metadata |
| `DELETE` | `/api/history/{id}` | Remove generation record and file |

---

## Further Reading

See [ARCHITECTURE.md](ARCHITECTURE.md) for the mathematical and architectural breakdown of Latent Diffusion Models, Classifier-Free Guidance, SDEdit Img2Img, and 4 GB VRAM memory optimization strategies.
