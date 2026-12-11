import React, { useRef, useState } from 'react';
import { UploadCloud, X, Image as ImageIcon } from 'lucide-react';

export default function Img2ImgUploader({
  sourceFile,
  sourcePreviewUrl,
  onSelectFile,
  onClearFile,
  strength,
  onStrengthChange,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    onSelectFile(file);
  };

  return (
    <div className="panel-card">
      <div className="section-header">
        <span className="section-title">
          <ImageIcon size={14} /> Source Image (Img2Img)
        </span>
        {sourcePreviewUrl && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClearFile}>
            <X size={13} /> Clear
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => handleFiles(e.target.files)}
      />

      {!sourcePreviewUrl ? (
        <div
          className={`upload-zone ${dragOver ? 'dragover' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          <UploadCloud size={28} style={{ color: '#818cf8', marginBottom: 8 }} />
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            Drop an image or click to browse
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            PNG, JPG, or WEBP · Auto-cropped to target resolution
          </div>
        </div>
      ) : (
        <div className="upload-preview-wrap">
          <img src={sourcePreviewUrl} alt="Img2Img source" />
        </div>
      )}

      <div className="slider-group">
        <div>
          <div className="field-label">
            <span>Denoising Strength</span>
            <span className="value-pill">{strength.toFixed(2)}</span>
          </div>
          <input
            type="range"
            className="range-slider"
            min={0.15}
            max={0.95}
            step={0.05}
            value={strength}
            onChange={(e) => onStrengthChange(parseFloat(e.target.value))}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10.5,
              color: 'var(--text-muted)',
              marginTop: 2,
            }}
          >
            <span>0.15 · Subtle refinement</span>
            <span>0.95 · Full re-imagination</span>
          </div>
        </div>
      </div>
      {sourceFile && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
          File: <span className="mono">{sourceFile.name}</span>
        </div>
      )}
    </div>
  );
}
