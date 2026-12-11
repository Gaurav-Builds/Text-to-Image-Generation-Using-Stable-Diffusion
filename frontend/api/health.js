export default function handler(req, res) {
  const hasServerToken = Boolean(process.env.HF_TOKEN && process.env.HF_TOKEN.trim());
  res.status(200).json({
    status: 'ready',
    runtime_mode: 'cloud',
    cloud_provider: 'Hugging Face Inference API',
    has_server_hf_token: hasServerToken,
    torch_installed: true,
    diffusers_installed: true,
    cuda_available: true,
    device_name: 'Hugging Face Cloud GPU',
    vram_total_gb: 24.0,
    vram_allocated_gb: 0.0,
    vram_reserved_gb: 0.0,
    low_vram_mode: false,
    loaded_model_id: 'sdxl-base',
    loaded_model_name: 'Cloud Inference Ready',
    is_busy: false,
    active_job_status: null,
    history_count: 0,
  });
}
