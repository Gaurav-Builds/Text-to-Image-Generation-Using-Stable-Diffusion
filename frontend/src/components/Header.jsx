import React from 'react';
import {
  Sparkles,
  Wand2,
  Images,
  Cpu,
  Layers,
  Trash2,
  Cloud,
  KeyRound,
} from 'lucide-react';

export default function Header({
  activeTab,
  onTabChange,
  health,
  historyCount,
  onUnloadModel,
  unloading,
  isCloudMode,
  hasCloudToken,
  onToggleTokenPanel,
}) {
  const dotClass = !health
    ? 'error'
    : !health.torch_installed || !health.diffusers_installed
      ? 'warn'
      : health.cuda_available
        ? ''
        : 'warn';

  return (
    <header className="top-header">
      <div className="brand-group">
        <div className="brand-icon">
          <Sparkles size={20} />
        </div>
        <div>
          <div className="brand-title">DiffuStudio</div>
          <div className="brand-subtitle">Text-to-Image Using Stable Diffusion</div>
        </div>
      </div>

      <nav className="nav-tabs" aria-label="Main navigation">
        <button
          className={`nav-tab ${activeTab === 'studio' ? 'active' : ''}`}
          onClick={() => onTabChange('studio')}
        >
          <Wand2 size={15} />
          Studio
        </button>
        <button
          className={`nav-tab ${activeTab === 'gallery' ? 'active' : ''}`}
          onClick={() => onTabChange('gallery')}
        >
          <Images size={15} />
          Gallery
          <span className="nav-badge">{historyCount}</span>
        </button>
        <button
          className={`nav-tab ${activeTab === 'architecture' ? 'active' : ''}`}
          onClick={() => onTabChange('architecture')}
        >
          <Layers size={15} />
          Architecture
        </button>
      </nav>

      <div className="header-telemetry">
        <div className="gpu-pill" title={health ? `Device: ${health.device_name}` : 'Connecting...'}>
          <span className={`status-dot ${dotClass}`} />
          {isCloudMode ? <Cloud size={14} /> : <Cpu size={14} />}
          <span>
            {!health
              ? 'Backend offline'
              : isCloudMode
                ? 'Cloud GPU · HF Inference'
                : health.cuda_available
                  ? `${health.device_name.replace('NVIDIA GeForce ', '')} · ${health.vram_allocated_gb}/${health.vram_total_gb} GB`
                  : health.device_name}
          </span>
          {!isCloudMode && health?.low_vram_mode && (
            <span className="value-pill" title="FP16 + Model CPU Offload + Attention/VAE Slicing enabled">
              4GB Opt
            </span>
          )}
        </div>

        {isCloudMode && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onToggleTokenPanel}
            title="Configure Hugging Face Access Token for cloud image generation"
          >
            <KeyRound size={13} color={hasCloudToken ? '#10b981' : '#f59e0b'} />
            {hasCloudToken ? 'HF Token Ready' : 'Cloud API Key'}
          </button>
        )}

        {!isCloudMode && health?.loaded_model_id && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={onUnloadModel}
            disabled={unloading || health.is_busy}
            title={`Unload ${health.loaded_model_name} to free VRAM`}
          >
            <Trash2 size={13} />
            Free VRAM
          </button>
        )}
      </div>
    </header>
  );
}
