import React, { useState } from 'react';
import { Sparkles, Palette, ShieldBan, Dices, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

export default function PromptPanel({
  prompt,
  onPromptChange,
  negativePrompt,
  onNegativePromptChange,
  styleId,
  onStyleChange,
  stylePresets,
  negativeTemplates,
  samplePrompts,
  supportsNegative,
  onEnhancePrompt,
  enhancing,
}) {
  const [showNegTemplates, setShowNegTemplates] = useState(true);

  const handleApplySample = (sample) => {
    onPromptChange(sample.prompt);
    if (sample.style_id) {
      onStyleChange(sample.style_id);
    }
  };

  const handleAppendNegative = (text) => {
    if (!negativePrompt.trim()) {
      onNegativePromptChange(text);
      return;
    }
    const existing = negativePrompt.toLowerCase();
    const fresh = text
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !existing.includes(s.toLowerCase()));
    if (fresh.length > 0) {
      onNegativePromptChange(`${negativePrompt.trim().replace(/,$/, '')}, ${fresh.join(', ')}`);
    }
  };

  const activePreset = stylePresets.find((s) => s.id === styleId);

  return (
    <div className="panel-card">
      <div className="section-header">
        <span className="section-title">
          <Sparkles size={14} /> Prompt Studio
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onEnhancePrompt}
          disabled={!prompt.trim() || enhancing}
          title="Enrich prompt with composition, lighting, and detail cues"
        >
          {enhancing ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
          Enhance
        </button>
      </div>

      <textarea
        className="textarea-input"
        placeholder="Describe the image you want Stable Diffusion to create..."
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        rows={4}
      />

      {samplePrompts.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="field-label" style={{ marginBottom: 4 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Dices size={12} /> Try an inspiration prompt
            </span>
          </div>
          <div className="chip-row">
            {samplePrompts.map((sample) => (
              <button
                key={sample.label}
                type="button"
                className="chip"
                onClick={() => handleApplySample(sample)}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Style Presets */}
      <div style={{ marginTop: 16 }}>
        <div className="field-label">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Palette size={13} /> Style Preset
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {activePreset?.category || 'Default'}
          </span>
        </div>
        <div className="style-grid">
          {stylePresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`style-card ${styleId === preset.id ? 'active' : ''}`}
              onClick={() => onStyleChange(preset.id)}
              title={preset.preview_hint}
            >
              <span className="style-swatch" style={{ backgroundColor: preset.accent }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {preset.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Negative Prompt */}
      <div style={{ marginTop: 16 }}>
        <div className="field-label">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ShieldBan size={13} /> Negative Prompt
          </span>
          <button
            type="button"
            className="chip"
            style={{ padding: '2px 8px' }}
            onClick={() => setShowNegTemplates((v) => !v)}
          >
            Templates {showNegTemplates ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
          </button>
        </div>

        <textarea
          className="textarea-input compact"
          placeholder={
            supportsNegative
              ? 'Things to avoid (e.g., blurry, lowres, watermark, deformed hands)...'
              : 'Note: SD-Turbo uses CFG 0.0 and ignores negative prompts.'
          }
          value={negativePrompt}
          onChange={(e) => onNegativePromptChange(e.target.value)}
          disabled={!supportsNegative}
          rows={2}
        />

        {showNegTemplates && supportsNegative && (
          <div className="chip-row">
            {negativeTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="chip"
                onClick={() => handleAppendNegative(tpl.text)}
                title={tpl.text}
              >
                + {tpl.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
