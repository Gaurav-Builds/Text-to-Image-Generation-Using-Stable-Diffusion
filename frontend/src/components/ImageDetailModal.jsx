import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Heart,
  ImagePlus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { getDownloadUrl } from '../api/client';

export default function ImageDetailModal({
  record,
  onClose,
  onToggleFavorite,
  onReuseParams,
  onSendToImg2Img,
  onDelete,
}) {
  const [copied, setCopied] = useState(false);

  if (!record) return null;

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(record.effective_prompt || record.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-image-pane">
          <img src={record.image_url} alt={record.prompt} />
        </div>

        <div className="modal-meta-pane">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Generation Metadata</div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              <X size={15} />
            </button>
          </div>

          <div>
            <div className="field-label">
              <span>User Prompt</span>
              <button type="button" className="chip" style={{ padding: '2px 7px' }} onClick={copyPrompt}>
                {copied ? <Check size={11} /> : <Copy size={11} />}
                {copied ? 'Copied' : 'Copy Full'}
              </button>
            </div>
            <div
              style={{
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 10,
                padding: 10,
                fontSize: 12.5,
                lineHeight: 1.5,
              }}
            >
              {record.prompt}
            </div>
          </div>

          {record.effective_prompt !== record.prompt && (
            <div>
              <div className="field-label">
                <span>Effective Prompt (with Style Preset)</span>
              </div>
              <div
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 10,
                  padding: 10,
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  color: 'var(--text-secondary)',
                }}
              >
                {record.effective_prompt}
              </div>
            </div>
          )}

          {record.negative_prompt && (
            <div>
              <div className="field-label">
                <span>Negative Prompt</span>
              </div>
              <div
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 10,
                  padding: 10,
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  color: 'var(--text-secondary)',
                }}
              >
                {record.negative_prompt}
              </div>
            </div>
          )}

          <div className="meta-kv-grid">
            <div className="meta-kv">
              <div className="meta-kv-label">Model</div>
              <div className="meta-kv-value">{record.model_name}</div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Mode / Style</div>
              <div className="meta-kv-value">
                {record.mode} · {record.style_id}
              </div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Seed</div>
              <div className="meta-kv-value mono">{record.seed}</div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Scheduler</div>
              <div className="meta-kv-value mono">{record.scheduler}</div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Steps / CFG</div>
              <div className="meta-kv-value">
                {record.steps} steps · CFG {record.guidance_scale}
              </div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Resolution</div>
              <div className="meta-kv-value">
                {record.width} × {record.height}
              </div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Latency</div>
              <div className="meta-kv-value">{record.generation_time_sec}s</div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Peak VRAM</div>
              <div className="meta-kv-value">
                {record.peak_vram_mb != null
                  ? `${(record.peak_vram_mb / 1024).toFixed(2)} GB`
                  : 'CPU'}
              </div>
            </div>
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Device: {record.device} · Created {new Date(record.created_at).toLocaleString()}
          </div>

          <div className="btn-group" style={{ marginTop: 'auto', paddingTop: 8 }}>
            <a
              href={getDownloadUrl(record)}
              download={record.filename || `diffustudio_${record.id}.png`}
              className="btn btn-primary btn-sm"
              style={{ textDecoration: 'none', flex: 1 }}
            >
              <Download size={14} /> Download PNG
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onReuseParams(record);
                onClose();
              }}
            >
              <Repeat size={14} /> Reuse
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onSendToImg2Img(record);
                onClose();
              }}
            >
              <ImagePlus size={14} /> Img2Img
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onToggleFavorite(record)}
            >
              <Heart
                size={14}
                fill={record.favorite ? '#f43f5e' : 'none'}
                color={record.favorite ? '#f43f5e' : 'currentColor'}
              />
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                onDelete(record.id);
                onClose();
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
