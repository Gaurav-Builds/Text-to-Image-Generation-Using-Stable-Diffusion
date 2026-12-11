import React from 'react';
import { Cpu, Layers, Gauge, ShieldCheck, Database, Terminal } from 'lucide-react';

export default function ArchitectureView({ health }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="panel-card">
        <div className="section-header">
          <span className="section-title">
            <Layers size={15} /> Latent Diffusion Pipeline (Stable Diffusion)
          </span>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Stable Diffusion operates inside a compressed <strong>latent space</strong> (64×64×4 for a
          512×512 RGB image — a 48× reduction in spatial dimensions) rather than directly in pixel
          space. This enables high-fidelity synthesis even on consumer laptop GPUs with 4 GB VRAM.
        </p>

        <div className="pipeline-flow">
          <div className="pipeline-step">
            <span className="step-num">Stage 01 · Conditioning</span>
            <strong>CLIP Text Encoder</strong>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Tokenizes your positive &amp; negative prompts (77 tokens) and projects them into
              768-dim semantic embeddings used to guide cross-attention layers.
            </p>
          </div>
          <div className="pipeline-step">
            <span className="step-num">Stage 02 · Latent Init</span>
            <strong>Gaussian Noise / VAE Encode</strong>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              In <code>txt2img</code>, starts from seeded Gaussian noise <code>z_T</code>. In{' '}
              <code>img2img</code>, encodes the input image via the VAE and adds noise proportional
              to <code>strength</code>.
            </p>
          </div>
          <div className="pipeline-step">
            <span className="step-num">Stage 03 · Denoising Loop</span>
            <strong>U-Net + Classifier-Free Guidance</strong>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Iteratively predicts &amp; subtracts noise using schedulers (DPM++ 2M Karras, Euler a,
              UniPC). Streams step callbacks over Server-Sent Events (SSE) to the UI.
            </p>
          </div>
          <div className="pipeline-step">
            <span className="step-num">Stage 04 · Reconstruction</span>
            <strong>VAE Decoder + Metadata</strong>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Decodes clean latents <code>z_0</code> back to 512×512+ RGB pixels, embeds full recipe
              chunks into PNG <code>tEXt</code> headers, and indexes the record in SQLite.
            </p>
          </div>
        </div>
      </div>

      <div className="arch-grid">
        <div className="panel-card">
          <div className="section-header">
            <span className="section-title">
              <Cpu size={14} /> Detected Hardware Profile
            </span>
          </div>
          <div className="meta-kv-grid">
            <div className="meta-kv">
              <div className="meta-kv-label">Compute Device</div>
              <div className="meta-kv-value">{health?.device_name || 'Offline'}</div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Total VRAM</div>
              <div className="meta-kv-value">
                {health ? `${health.vram_total_gb} GB` : '—'}
              </div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Low-VRAM Profile</div>
              <div className="meta-kv-value">
                {health?.low_vram_mode ? 'Active (≤ 6 GB)' : 'Standard'}
              </div>
            </div>
            <div className="meta-kv">
              <div className="meta-kv-label">Loaded Pipeline</div>
              <div className="meta-kv-value">{health?.loaded_model_name || 'Idle (Lazy)'}</div>
            </div>
          </div>
        </div>

        <div className="panel-card">
          <div className="section-header">
            <span className="section-title">
              <Gauge size={14} /> 4 GB VRAM Optimizations
            </span>
          </div>
          <ul style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.75, paddingLeft: 18 }}>
            <li><strong>FP16 Half-Precision:</strong> Cuts weight footprint by 50% on Tensor Cores.</li>
            <li><strong>Model CPU Offloading:</strong> Streams CLIP, U-Net, and VAE onto GPU per stage (~2.2–2.6 GB peak).</li>
            <li><strong>Attention &amp; VAE Slicing/Tiling:</strong> Eliminates peak memory spikes during attention and decoding.</li>
            <li><strong>Shared txt2img/img2img Weights:</strong> Zero duplicate VRAM via <code>from_pipe()</code>.</li>
            <li><strong>Automatic OOM Fallback:</strong> Retries with sequential CPU offload if CUDA OOM triggers.</li>
          </ul>
        </div>

        <div className="panel-card">
          <div className="section-header">
            <span className="section-title">
              <Database size={14} /> Persistence &amp; Evaluation
            </span>
          </div>
          <ul style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.75, paddingLeft: 18 }}>
            <li><strong>SQLite History Index:</strong> Searchable prompts, seeds, latencies, peak VRAM, and favorites.</li>
            <li><strong>PNG Metadata Chunks:</strong> Every downloaded PNG embeds JSON generation parameters in <code>tEXt</code>.</li>
            <li><strong>Benchmark Suite:</strong> Run <code>evaluation/benchmark_models.py</code> to compare models on Latency, Peak VRAM, and CLIP Score.</li>
          </ul>
        </div>
      </div>

      <div className="panel-card">
        <div className="section-header">
          <span className="section-title">
            <Terminal size={14} /> Academic Evaluation Command
          </span>
        </div>
        <pre
          className="mono"
          style={{
            background: 'var(--bg-input)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 10,
            padding: 14,
            fontSize: 12.5,
            overflowX: 'auto',
            color: '#c7d2fe',
          }}
        >
          python evaluation/benchmark_models.py --models sd-turbo sd-1.5 --num-prompts 4
        </pre>
      </div>
    </div>
  );
}
