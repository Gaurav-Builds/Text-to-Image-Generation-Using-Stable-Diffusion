import React, { useState } from 'react';
import {
  Download,
  Heart,
  ImagePlus,
  Info,
  Loader2,
  Repeat,
  Sparkles,
  SplitSquareHorizontal,
  XCircle,
} from 'lucide-react';
import { getDownloadUrl } from '../api/client';

export default function CanvasStage({
  activeImage,
  batchImages,
  onSelectActiveImage,
  recentHistory,
  isGenerating,
  progress,
  onCancel,
  onToggleFavorite,
  onReuseParams,
  onSendToImg2Img,
  onOpenDetail,
}) {
  const [compareMode, setCompareMode] = useState(false);

  const canCompare = Boolean(activeImage?.mode === 'img2img' && activeImage?.source_image_url);

  return (
    <div className="stage-column">
      <div className="panel-card" style={{ padding: 14 }}>
        <div className="canvas-frame">
          {isGenerating && (
            <div className="progress-overlay">
              <Loader2 size={36} className="spin" style={{ color: '#818cf8' }} />
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 600 }}>
                  {progress?.stage || 'Initializing Stable Diffusion pipeline...'}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {progress?.total_steps > 0
                    ? `Step ${progress.step}/${progress.total_steps} · Image ${progress.image_index || 1}/${progress.num_images || 1} · ${progress.elapsed_sec ?? 0}s elapsed`
                    : `${progress?.elapsed_sec ?? 0}s elapsed`}
                </div>
              </div>
              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${Math.max(4, progress?.percent ?? 5)}%` }}
                />
              </div>
              <div className="mono" style={{ fontSize: 12, color: '#c7d2fe' }}>
                {progress?.percent ?? 5}%
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={onCancel}>
                <XCircle size={14} /> Cancel Generation
              </button>
            </div>
          )}

          {activeImage ? (
            canCompare && compareMode ? (
              <div className="compare-grid">
                <div className="compare-pane">
                  <span className="compare-label">Source Input</span>
                  <img src={activeImage.source_image_url} alt="Source input" />
                </div>
                <div className="compare-pane">
                  <span className="compare-label">
                    Generated Output (Strength {activeImage.strength})
                  </span>
                  <img src={activeImage.image_url} alt={activeImage.prompt} />
                </div>
              </div>
            ) : (
              <img
                src={activeImage.image_url}
                alt={activeImage.prompt}
                className="stage-image"
                onClick={() => onOpenDetail(activeImage)}
                style={{ cursor: 'zoom-in' }}
                title="Click to inspect full metadata"
              />
            )
          ) : (
            <div className="empty-stage">
              <div className="empty-icon">
                <Sparkles size={28} />
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                Ready to Create with Stable Diffusion
              </h2>
              <p style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                Write a prompt or pick an inspiration template on the left, choose a style preset,
                and run local GPU-accelerated latent diffusion tuned for your RTX 3050 4 GB VRAM.
              </p>
            </div>
          )}
        </div>

        {/* Batch Thumbnails if > 1 image generated */}
        {batchImages.length > 1 && (
          <div style={{ marginTop: 12 }}>
            <div className="field-label">
              <span>Current Batch ({batchImages.length} images)</span>
            </div>
            <div className="thumb-strip">
              {batchImages.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  className={`thumb-item ${activeImage?.id === img.id ? 'active' : ''}`}
                  onClick={() => onSelectActiveImage(img)}
                >
                  <img src={img.image_url} alt={img.prompt} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Toolbar & Metadata Strip */}
        {activeImage && (
          <div style={{ marginTop: 14 }}>
            <div className="stage-toolbar">
              <div className="btn-group">
                <a
                  href={getDownloadUrl(activeImage)}
                  download={activeImage.filename || `diffustudio_${activeImage.id}.png`}
                  className="btn btn-primary btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <Download size={14} /> Download PNG
                </a>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onSendToImg2Img(activeImage)}
                >
                  <ImagePlus size={14} /> Send to Img2Img
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onReuseParams(activeImage)}
                >
                  <Repeat size={14} /> Reuse Settings
                </button>
                {canCompare && (
                  <button
                    type="button"
                    className={`btn btn-sm ${compareMode ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setCompareMode((v) => !v)}
                  >
                    <SplitSquareHorizontal size={14} />
                    {compareMode ? 'Output Only' : 'Compare Source'}
                  </button>
                )}
              </div>

              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onToggleFavorite(activeImage)}
                >
                  <Heart
                    size={14}
                    fill={activeImage.favorite ? '#f43f5e' : 'none'}
                    color={activeImage.favorite ? '#f43f5e' : 'currentColor'}
                  />
                  {activeImage.favorite ? 'Saved' : 'Favorite'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenDetail(activeImage)}
                >
                  <Info size={14} /> Inspect
                </button>
              </div>
            </div>

            <div className="meta-strip">
              <span className="meta-pill">
                Mode: <strong>{activeImage.mode}</strong>
              </span>
              <span className="meta-pill">
                Model: <strong>{activeImage.model_name}</strong>
              </span>
              <span className="meta-pill mono">
                Seed: <strong>{activeImage.seed}</strong>
              </span>
              <span className="meta-pill">
                Steps: <strong>{activeImage.steps}</strong>
              </span>
              <span className="meta-pill">
                CFG: <strong>{activeImage.guidance_scale}</strong>
              </span>
              <span className="meta-pill">
                Size: <strong>{activeImage.width}×{activeImage.height}</strong>
              </span>
              <span className="meta-pill">
                Time: <strong>{activeImage.generation_time_sec}s</strong>
              </span>
              {activeImage.peak_vram_mb != null && (
                <span className="meta-pill">
                  Peak VRAM: <strong>{(activeImage.peak_vram_mb / 1024).toFixed(2)} GB</strong>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recent Generations Filmstrip */}
      {recentHistory.length > 0 && (
        <div className="panel-card" style={{ padding: 14 }}>
          <div className="section-header" style={{ marginBottom: 10 }}>
            <span className="section-title">Recent Generations</span>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Click any thumbnail to inspect
            </span>
          </div>
          <div className="thumb-strip">
            {recentHistory.slice(0, 14).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`thumb-item ${activeImage?.id === item.id ? 'active' : ''}`}
                onClick={() => onSelectActiveImage(item)}
                title={item.prompt}
              >
                <img src={item.image_url} alt={item.prompt} loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
