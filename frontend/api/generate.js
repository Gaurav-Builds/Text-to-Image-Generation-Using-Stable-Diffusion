import crypto from 'node:crypto';
import {
  applyStylePreset,
  CLOUD_MODELS,
  DEFAULT_CLOUD_MODEL_ID,
  resolveHfToken,
} from './_shared.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ detail: 'Method not allowed' });
  }

  const token = resolveHfToken(req);
  if (!token) {
    return res.status(401).json({
      detail:
        'Hugging Face Access Token required for cloud generation. Click "Cloud API Key" in the top bar to enter your free hf_... token (from huggingface.co/settings/tokens), or configure HF_TOKEN in Vercel Project Settings.',
    });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const prompt = (body.prompt || '').trim();
  if (!prompt) {
    return res.status(400).json({ detail: 'Prompt cannot be empty.' });
  }

  const modelId = body.model_id || DEFAULT_CLOUD_MODEL_ID;
  const modelMeta =
    CLOUD_MODELS.find((m) => m.id === modelId) ||
    CLOUD_MODELS.find((m) => m.id === DEFAULT_CLOUD_MODEL_ID);

  const styleId = body.style_id || 'none';
  const scheduler = body.scheduler || modelMeta.recommended_scheduler || 'dpmpp_2m_karras';
  const width = Math.min(1024, Math.max(256, Math.floor((Number(body.width) || 768) / 8) * 8));
  const height = Math.min(1024, Math.max(256, Math.floor((Number(body.height) || 768) / 8) * 8));
  const steps = Math.min(50, Math.max(1, Number(body.steps) || modelMeta.default_steps));
  const guidanceScale = Number.isFinite(Number(body.guidance_scale))
    ? Number(body.guidance_scale)
    : modelMeta.default_cfg;
  const numImages = Math.min(2, Math.max(1, Number(body.num_images) || 1));
  const baseSeed =
    body.seed !== null && body.seed !== undefined && body.seed !== ''
      ? Number(body.seed)
      : Math.floor(Math.random() * 2147483647);

  const { effectivePrompt, effectiveNegative } = applyStylePreset(
    prompt,
    body.negative_prompt || '',
    styleId,
    modelMeta.supports_negative_prompt
  );

  const jobId = body.job_id || crypto.randomBytes(6).toString('hex');
  const startTotal = Date.now();
  const records = [];

  try {
    for (let i = 0; i < numImages; i++) {
      const imgSeed = (baseSeed + i) % 2147483647;
      const t0 = Date.now();

      const parameters = {
        num_inference_steps: steps,
        width,
        height,
        seed: imgSeed,
      };
      if (modelMeta.supports_negative_prompt) {
        parameters.guidance_scale = guidanceScale;
        if (effectiveNegative) {
          parameters.negative_prompt = effectiveNegative;
        }
      }

      const hfUrl = `https://router.huggingface.co/hf-inference/models/${modelMeta.repo_id}`;
      const hfRes = await fetch(hfUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'image/png',
        },
        body: JSON.stringify({
          inputs: effectivePrompt,
          parameters,
        }),
      });

      if (!hfRes.ok) {
        const errText = await hfRes.text();
        let errDetail = errText;
        try {
          const parsed = JSON.parse(errText);
          errDetail = parsed.error || parsed.message || errText;
        } catch {
          // plain text error
        }
        if (hfRes.status === 401 || hfRes.status === 403) {
          return res.status(401).json({
            detail: `Hugging Face rejected the token (${hfRes.status}): ${errDetail}. Make sure your token has "Make calls to Inference Providers" permission.`,
          });
        }
        if (hfRes.status === 503) {
          return res.status(503).json({
            detail: `Model ${modelMeta.name} is warming up on Hugging Face Cloud GPUs. Please retry in ~15 seconds. (${errDetail})`,
          });
        }
        return res.status(hfRes.status >= 400 && hfRes.status < 600 ? hfRes.status : 502).json({
          detail: `Cloud inference error (${hfRes.status}): ${errDetail}`,
        });
      }

      const contentType = hfRes.headers.get('content-type') || 'image/png';
      const arrayBuf = await hfRes.arrayBuffer();
      const base64 = Buffer.from(arrayBuf).toString('base64');
      const dataUrl = `data:${contentType.split(';')[0]};base64,${base64}`;
      const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));
      const recordId = crypto.randomBytes(6).toString('hex');

      records.push({
        id: recordId,
        filename: `diffustudio_${recordId}_seed${imgSeed}.png`,
        image_url: dataUrl,
        mode: 'txt2img',
        prompt,
        effective_prompt: effectivePrompt,
        negative_prompt: effectiveNegative,
        model_id: modelMeta.id,
        model_name: modelMeta.name,
        style_id: styleId,
        scheduler,
        width,
        height,
        steps,
        guidance_scale: guidanceScale,
        seed: imgSeed,
        strength: null,
        source_image_url: null,
        generation_time_sec: elapsedSec,
        peak_vram_mb: null,
        device: 'Hugging Face Cloud GPU',
        favorite: false,
        created_at: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      job_id: jobId,
      images: records,
      total_time_sec: Number(((Date.now() - startTotal) / 1000).toFixed(2)),
    });
  } catch (err) {
    return res.status(500).json({
      detail: `Cloud generation failed: ${err?.message || String(err)}`,
    });
  }
}
