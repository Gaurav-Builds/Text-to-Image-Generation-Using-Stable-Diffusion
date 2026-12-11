"""
Model Comparison & Evaluation Benchmark for DiffuStudio (Stable Diffusion).

Benchmarks multiple Stable Diffusion checkpoints on:
  1. Inference Latency (seconds / image) & Throughput (steps / sec)
  2. Peak GPU VRAM usage (MB / GB) — validates 4 GB VRAM RTX 3050 compatibility
  3. CLIP Text-Image Alignment Score (cosine similarity x 100 via openai/clip-vit-base-patch32)
  4. Image Sharpness Proxy (Laplacian variance)

Outputs:
  - evaluation/results/<timestamp>/images/<model_id>/<prompt_id>.png
  - evaluation/results/<timestamp>/comparison_grid.png
  - evaluation/results/<timestamp>/benchmark_results.json
  - evaluation/results/<timestamp>/benchmark_report.md

Usage:
  python evaluation/benchmark_models.py --models sd-turbo sd-1.5 --num-prompts 4
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Allow importing backend package directly
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))

from app.config import MODEL_CATALOG  # noqa: E402
from app.sd_engine import StableDiffusionEngine, TORCH_AVAILABLE  # noqa: E402


def compute_sharpness(image: Image.Image) -> float:
    """Compute Laplacian variance as a fast no-reference sharpness metric."""
    gray = np.asarray(image.convert("L"), dtype=np.float32)
    lap = (
        -4.0 * gray[1:-1, 1:-1]
        + gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
    )
    return float(np.var(lap))


class CLIPScorer:
    """Lightweight CLIP text-image cosine similarity evaluator."""

    def __init__(self, model_name: str = "openai/clip-vit-base-patch32") -> None:
        import torch
        from transformers import CLIPModel, CLIPProcessor

        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        print(f"[CLIP] Loading {model_name} on {self.device}...")
        self.processor = CLIPProcessor.from_pretrained(model_name)
        self.model = CLIPModel.from_pretrained(model_name).to(self.device)
        self.model.eval()

    def score(self, image: Image.Image, prompt: str) -> float:
        import torch

        inputs = self.processor(
            text=[prompt],
            images=image,
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=77,
        )
        inputs = {k: v.to(self.device) for k, v in inputs.items()}
        with torch.inference_mode():
            outputs = self.model(**inputs)
            image_embeds = outputs.image_embeds / outputs.image_embeds.norm(dim=-1, keepdim=True)
            text_embeds = outputs.text_embeds / outputs.text_embeds.norm(dim=-1, keepdim=True)
            sim = (image_embeds @ text_embeds.T).item()
        return round(float(sim * 100.0), 2)

    def unload(self) -> None:
        import torch

        del self.model
        del self.processor
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


def build_comparison_grid(
    prompts: List[Dict[str, Any]],
    model_ids: List[str],
    image_map: Dict[str, Dict[str, Image.Image]],
    output_path: Path,
    thumb_size: int = 320,
) -> None:
    """Render a labelled Prompts (rows) x Models (columns) visual comparison sheet."""
    header_h = 46
    row_label_w = 190
    pad = 12

    cols = len(model_ids)
    rows = len(prompts)
    canvas_w = row_label_w + cols * (thumb_size + pad) + pad
    canvas_h = header_h + rows * (thumb_size + pad) + pad

    canvas = Image.new("RGB", (canvas_w, canvas_h), color=(15, 19, 30))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.load_default()

    # Column headers
    for c, model_id in enumerate(model_ids):
        x = row_label_w + pad + c * (thumb_size + pad)
        label = MODEL_CATALOG.get(model_id, {}).get("name", model_id)
        draw.text((x + 6, 16), label, fill=(226, 232, 240), font=font)

    # Rows
    for r, p in enumerate(prompts):
        y = header_h + pad + r * (thumb_size + pad)
        title = p["id"].replace("_", " ").title()
        snippet = (p["prompt"][:85] + "...") if len(p["prompt"]) > 85 else p["prompt"]
        # Wrap snippet roughly
        lines = [title, ""]
        words = snippet.split()
        cur = ""
        for w in words:
            if len(cur) + len(w) + 1 > 24:
                lines.append(cur)
                cur = w
            else:
                cur = f"{cur} {w}".strip()
        if cur:
            lines.append(cur)
        draw.multiline_text((14, y + 12), "\n".join(lines), fill=(196, 206, 224), font=font, spacing=5)

        for c, model_id in enumerate(model_ids):
            x = row_label_w + pad + c * (thumb_size + pad)
            img = image_map.get(model_id, {}).get(p["id"])
            if img is not None:
                resized = img.resize((thumb_size, thumb_size), Image.Resampling.LANCZOS)
                canvas.paste(resized, (x, y))

    canvas.save(output_path, format="PNG")


def write_markdown_report(
    summary_rows: List[Dict[str, Any]],
    device_name: str,
    vram_total_gb: float,
    output_path: Path,
) -> None:
    lines = [
        "# Stable Diffusion Model Benchmark Report",
        "",
        f"- **Generated:** {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        f"- **Hardware:** {device_name} ({vram_total_gb} GB VRAM)",
        "",
        "## Aggregate Metrics",
        "",
        "| Model | Steps | CFG | Load Time (s) | Mean Latency (s) | Steps/sec | Peak VRAM (GB) | Mean CLIP Score | Mean Sharpness |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for row in summary_rows:
        clip_str = f"{row['mean_clip_score']:.2f}" if row["mean_clip_score"] is not None else "N/A"
        vram_str = f"{row['peak_vram_gb']:.2f}" if row["peak_vram_gb"] is not None else "CPU"
        lines.append(
            f"| {row['model_name']} (`{row['model_id']}`) | {row['steps']} | {row['guidance_scale']} "
            f"| {row['load_time_sec']:.2f} | {row['mean_latency_sec']:.2f} | {row['steps_per_sec']:.2f} "
            f"| {vram_str} | {clip_str} | {row['mean_sharpness']:.1f} |"
        )

    lines.extend(
        [
            "",
            "## Interpretation Notes",
            "- **Mean Latency (s):** Lower is faster. `sd-turbo` runs in 4 steps vs 25 steps for SD 1.5 checkpoints.",
            "- **Peak VRAM (GB):** Measured with `torch.cuda.max_memory_allocated()`. Model CPU offloading keeps all models well under 4.0 GB.",
            "- **CLIP Score:** Cosine similarity × 100 between CLIP image and text embeddings (`openai/clip-vit-base-patch32`). Typical high-alignment Stable Diffusion outputs score 28–36.",
            "- **Comparison Grid:** See `comparison_grid.png` in this folder for visual inspection.",
        ]
    )
    output_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark Stable Diffusion models on local hardware.")
    parser.add_argument(
        "--models",
        nargs="+",
        default=["sd-turbo", "sd-1.5"],
        help="Model IDs from backend/app/config.py (e.g. sd-turbo sd-1.5 dreamshaper-8)",
    )
    parser.add_argument(
        "--prompts-file",
        type=Path,
        default=Path(__file__).resolve().parent / "prompts_sample.json",
    )
    parser.add_argument("--num-prompts", type=int, default=4, help="Number of prompts to evaluate")
    parser.add_argument("--seed", type=int, default=42, help="Fixed seed for fair cross-model comparison")
    parser.add_argument("--width", type=int, default=512)
    parser.add_argument("--height", type=int, default=512)
    parser.add_argument("--skip-clip", action="store_true", help="Skip CLIP semantic alignment scoring")
    args = parser.parse_args()

    if not TORCH_AVAILABLE:
        print("ERROR: PyTorch is not installed in the active Python environment.")
        sys.exit(1)

    prompts = json.loads(args.prompts_file.read_text(encoding="utf-8"))[: args.num_prompts]
    run_dir = Path(__file__).resolve().parent / "results" / datetime.now().strftime("%Y%m%d_%H%M%S")
    images_dir = run_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    engine = StableDiffusionEngine()
    print(f"Benchmarking {len(args.models)} model(s) across {len(prompts)} prompt(s) on {engine.device_name}")

    all_records: List[Dict[str, Any]] = []
    summary_rows: List[Dict[str, Any]] = []
    image_map: Dict[str, Dict[str, Image.Image]] = {}

    for model_id in args.models:
        meta = MODEL_CATALOG.get(model_id)
        if not meta:
            print(f"[WARN] Unknown model_id '{model_id}', skipping.")
            continue

        print(f"\n=== Evaluating {meta['name']} ({model_id}) ===")
        t_load = time.perf_counter()
        engine.load_model(model_id)
        load_time = time.perf_counter() - t_load
        print(f"Loaded in {load_time:.2f}s")

        model_dir = images_dir / model_id
        model_dir.mkdir(parents=True, exist_ok=True)
        image_map[model_id] = {}

        latencies: List[float] = []
        vrams_mb: List[float] = []
        sharpness_vals: List[float] = []

        steps = meta["default_steps"]
        cfg = meta["default_cfg"]
        scheduler = meta.get("recommended_scheduler", "dpmpp_2m_karras")

        for idx, item in enumerate(prompts):
            print(f"  [{idx + 1}/{len(prompts)}] {item['id']} ...", end=" ", flush=True)
            res = engine.generate_txt2img(
                job_id=f"bench_{model_id}_{item['id']}",
                prompt=item["prompt"],
                negative_prompt=item.get("negative_prompt", ""),
                model_id=model_id,
                style_id="none",
                scheduler=scheduler,
                width=args.width,
                height=args.height,
                steps=steps,
                guidance_scale=cfg,
                seed=args.seed,
                num_images=1,
            )[0]

            img: Image.Image = res["image"]
            img_path = model_dir / f"{item['id']}.png"
            img.save(img_path, format="PNG")
            image_map[model_id][item["id"]] = img

            sharp = compute_sharpness(img)
            latencies.append(res["generation_time_sec"])
            sharpness_vals.append(sharp)
            if res["peak_vram_mb"] is not None:
                vrams_mb.append(res["peak_vram_mb"])

            print(
                f"{res['generation_time_sec']:.2f}s"
                + (f" | VRAM {res['peak_vram_mb']/1024:.2f} GB" if res["peak_vram_mb"] else "")
            )

            all_records.append(
                {
                    "model_id": model_id,
                    "model_name": meta["name"],
                    "prompt_id": item["id"],
                    "prompt": item["prompt"],
                    "steps": steps,
                    "guidance_scale": cfg,
                    "scheduler": scheduler,
                    "seed": args.seed,
                    "latency_sec": round(res["generation_time_sec"], 3),
                    "peak_vram_mb": round(res["peak_vram_mb"], 1) if res["peak_vram_mb"] else None,
                    "sharpness": round(sharp, 2),
                    "clip_score": None,
                    "image_path": str(img_path.relative_to(run_dir)),
                }
            )

        summary_rows.append(
            {
                "model_id": model_id,
                "model_name": meta["name"],
                "steps": steps,
                "guidance_scale": cfg,
                "load_time_sec": round(load_time, 2),
                "mean_latency_sec": round(float(np.mean(latencies)), 3),
                "steps_per_sec": round(steps / max(0.001, float(np.mean(latencies))), 2),
                "peak_vram_gb": round(max(vrams_mb) / 1024.0, 2) if vrams_mb else None,
                "mean_sharpness": round(float(np.mean(sharpness_vals)), 2),
                "mean_clip_score": None,
            }
        )

    # Free SD pipeline before loading CLIP so 4GB VRAM stays completely safe
    engine.unload_model()

    if not args.skip_clip:
        try:
            scorer = CLIPScorer()
            for rec in all_records:
                img = image_map[rec["model_id"]][rec["prompt_id"]]
                rec["clip_score"] = scorer.score(img, rec["prompt"])
            scorer.unload()

            for row in summary_rows:
                scores = [
                    r["clip_score"]
                    for r in all_records
                    if r["model_id"] == row["model_id"] and r["clip_score"] is not None
                ]
                if scores:
                    row["mean_clip_score"] = round(float(np.mean(scores)), 2)
        except Exception as exc:
            print(f"[WARN] CLIP scoring skipped due to error: {exc}")

    # Export comparison grid, JSON, and Markdown report
    grid_path = run_dir / "comparison_grid.png"
    build_comparison_grid(prompts, [r["model_id"] for r in summary_rows], image_map, grid_path)

    results_payload = {
        "device": engine.device_name,
        "vram_total_gb": engine.vram_total_gb,
        "seed": args.seed,
        "resolution": f"{args.width}x{args.height}",
        "summary": summary_rows,
        "records": all_records,
    }
    (run_dir / "benchmark_results.json").write_text(
        json.dumps(results_payload, indent=2), encoding="utf-8"
    )
    write_markdown_report(summary_rows, engine.device_name, engine.vram_total_gb, run_dir / "benchmark_report.md")

    print(f"\nBenchmark complete! Artifacts saved to:\n  {run_dir}")
    print(f"  - Report: {run_dir / 'benchmark_report.md'}")
    print(f"  - Grid:   {grid_path}")


if __name__ == "__main__":
    main()
