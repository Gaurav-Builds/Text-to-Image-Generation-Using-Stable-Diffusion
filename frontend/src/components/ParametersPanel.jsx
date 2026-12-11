import React from 'react';
import { Sliders, Cpu, Shuffle, Lock, DownloadCloud, Loader2 } from 'lucide-react';

export default function ParametersPanel({
  models,
  schedulers,
  aspectRatios,
  modelId,
  onModelChange,
  scheduler,
  onSchedulerChange,
  width,
  height,
  onAspectChange,
  steps,
  onStepsChange,
  guidanceScale,
  onGuidanceChange,
  numImages,
  onNumImagesChange,
  seed,
  onSeedChange,
  loadedModelId,
  onPreloadModel,
  preloading,
  isBusy,
  isCloudMode,
}) {
  const currentModel = models.find((m) => m.id === modelId) || models[0];

  const randomizeSeed = () => {
    onSeedChange('');
  };

  const pickFixedSeed = () => {
    onSeedChange(String(Math.floor(Math.random() * 2147483647)));
  };

  return (
    <div className="panel-card">
      <div className="section-header">
        <span className="section-title">
          <Sliders size={14} /> Diffusion Parameters
        </span>
        {!isCloudMode && currentModel && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPreloadModel(modelId)}
            disabled={preloading || isBusy || loadedModelId === modelId}
            title="Download and warm up model weights into memory"
          >
            {preloading ? (
              <Loader2 size={13} className="spin" />
            ) : (
              <DownloadCloud size={13} />
            )}
            {loadedModelId === modelId ? 'Loaded' : 'Preload'}
          </button>
        )}
      </div>

      {/* Model Select */}
      <div style={{ marginBottom: 12 }}>
        <div className="field-label">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Cpu size={13} /> Checkpoint Model
          </span>
          {currentModel && (
            <span className="value-pill">~{currentModel.vram_estimate_gb} GB VRAM</span>
          )}
        </div>
        <select
          className="select-input"
          value={modelId}
          onChange={(e) => onModelChange(e.target.value)}
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} — {m.tag}
            </option>
          ))}
        </select>
        {currentModel && (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 5, lineHeight: 1.4 }}>
            {currentModel.description}
          </div>
        )}
      </div>

      {/* Aspect Ratio */}
      <div style={{ marginBottom: 12 }}>
        <div className="field-label">
          <span>Aspect Ratio & Resolution</span>
          <span className="value-pill">
            {width} × {height}
          </span>
        </div>
        <div className="ratio-grid">
          {aspectRatios.map((r) => {
            const active = r.width === width && r.height === height;
            return (
              <button
                key={r.id}
                type="button"
                className={`ratio-btn ${active ? 'active' : ''}`}
                onClick={() => onAspectChange(r.width, r.height)}
              >
                {r.id}
                <span>
                  {r.width}×{r.height}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scheduler */}
      <div style={{ marginBottom: 12 }}>
        <div className="field-label">
          <span>Noise Scheduler</span>
        </div>
        <select
          className="select-input"
          value={scheduler}
          onChange={(e) => onSchedulerChange(e.target.value)}
        >
          {schedulers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Sliders */}
      <div className="slider-group">
        <div>
          <div className="field-label">
            <span>Inference Steps</span>
            <span className="value-pill">{steps}</span>
          </div>
          <input
            type="range"
            className="range-slider"
            min={currentModel?.min_steps ?? 1}
            max={currentModel?.max_steps ?? 50}
            step={1}
            value={steps}
            onChange={(e) => onStepsChange(parseInt(e.target.value, 10))}
          />
        </div>

        <div>
          <div className="field-label">
            <span>Guidance Scale (CFG)</span>
            <span className="value-pill">{guidanceScale.toFixed(1)}</span>
          </div>
          <input
            type="range"
            className="range-slider"
            min={currentModel?.min_cfg ?? 0}
            max={currentModel?.max_cfg ?? 15}
            step={0.5}
            value={guidanceScale}
            onChange={(e) => onGuidanceChange(parseFloat(e.target.value))}
          />
        </div>

        <div>
          <div className="field-label">
            <span>Batch Count (Sequential VRAM-Safe)</span>
            <span className="value-pill">{numImages} image{numImages > 1 ? 's' : ''}</span>
          </div>
          <input
            type="range"
            className="range-slider"
            min={1}
            max={4}
            step={1}
            value={numImages}
            onChange={(e) => onNumImagesChange(parseInt(e.target.value, 10))}
          />
        </div>

        {/* Seed */}
        <div>
          <div className="field-label">
            <span>Seed (Empty = Random)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="chip"
                style={{ padding: '2px 7px' }}
                onClick={randomizeSeed}
                title="Use random seed each run"
              >
                <Shuffle size={11} /> Auto
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '2px 7px' }}
                onClick={pickFixedSeed}
                title="Generate a fixed random seed"
              >
                <Lock size={11} /> Roll
              </button>
            </div>
          </div>
          <input
            type="number"
            className="text-input mono"
            placeholder="Random seed"
            value={seed}
            min={0}
            max={2147483647}
            onChange={(e) => onSeedChange(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
