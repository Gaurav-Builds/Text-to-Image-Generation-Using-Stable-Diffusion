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
        'Hugging Face Access Token required for cloud image-to-image. Click "Cloud API Key" in the top bar to enter your free hf_... token, or set HF_TOKEN in Vercel Project Settings.',
    });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const prompt = (body.prompt || '').trim();
  const imageBase64 = body.image_base64 || '';
  if (!prompt) {
    return res.status(400).json({ detail: 'Prompt cannot be empty.' });
  }
  if (!imageBase64) {
    return res.status(400).json({ detail: 'Source image is required for Image-to-Image.' });
  }

  const modelId = body.model_id || DEFAULT_CLOUD_MODEL_ID;
  const modelMeta =
    CLOUD_MODELS.find((m) => m.id === modelId) ||
    CLOUD_MODELS.find((m) => m.id === DEFAULT_CLOUD_MODEL_ID);
  const styleId = body.style_id || 'none';
  const steps = Math.min(50, Math.max(4, Number(body.steps) || 25));
  const guidanceScale = Number.isFinite(Number(body.guidance_scale))
    ? Number(body.guidance_scale)
    : 7.5;
  const strength = Math.min(0.95, Math.max(0.15, Number(body.strength) || 0.65));
  const width = Math.min(1024, Math.max(256, Math.floor((Number(body.width) || 768) / 8) * 8));
  const height = Math.min(1024, Math.max(256, Math.floor((Number(body.height) || 768) / 8) * 8));
  const seed =
    body.seed !== null && body.seed !== undefined && body.seed !== ''
      ? Number(body.seed)
      : Math.floor(Math.random() * 2147483647);

  const { effectivePrompt, effectiveNegative } = applyStylePreset(
    prompt,
    body.negative_prompt || '',
    styleId,
    true
  );

  // Strip data URL prefix if present
  const pureBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  const t0 = Date.now();

  try {
    // Use InstructPix2Pix / SDXL img2img compatible Hugging Face router payload
    const hfUrl = `https://router.huggingface.co/hf-inference/models/timbrooks/instruct-pix2pix`;
    const hfRes = await fetch(hfUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'image/png',
      },
      body: JSON.stringify({
        inputs: pureBase64,
        parameters: {
          prompt: effectivePrompt,
          negative_prompt: effectiveNegative || undefined,
          num_inference_steps: steps,
          guidance_scale: guidanceScale,
          strength,
        },
      }),
    });

    if (!hfRes.ok) {
      const errText = await hfRes.text();
      return res.status(hfRes.status >= 400 && hfRes.status < 600 ? hfRes.status : 502).json({
        detail: `Cloud Img2Img error (${hfRes.status}): ${errText.slice(0, 260)}`,
      });
    }

    const contentType = hfRes.headers.get('content-type') || 'image/png';
    const arrayBuf = await hfRes.arrayBuffer();
    const outBase64 = Buffer.from(arrayBuf).toString('base64');
    const dataUrl = `data:${contentType.split(';')[0]};base64,${outBase64}`;
    const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));
    const recordId = crypto.randomBytes(6).toString('hex');

    return res.status(200).json({
      job_id: body.job_id || crypto.randomBytes(6).toString('hex'),
      images: [
        {
          id: recordId,
          filename: `diffustudio_img2img_${recordId}.png`,
          image_url: dataUrl,
          mode: 'img2img',
          prompt,
          effective_prompt: effectivePrompt,
          negative_prompt: effectiveNegative,
          model_id: modelMeta.id,
          model_name: `${modelMeta.name} (Img2Img)`,
          style_id: styleId,
          scheduler: body.scheduler || 'euler_a',
          width,
          height,
          steps,
          guidance_scale: guidanceScale,
          seed,
          strength,
          source_image_url: imageBase64.startsWith('data:') ? imageBase64 : `data:image/png;base64,${pureBase64}`,
          generation_time_sec: elapsedSec,
          peak_vram_mb: null,
          device: 'Hugging Face Cloud GPU',
          favorite: false,
          created_at: new Date().toISOString(),
        },
      ],
      total_time_sec: elapsedSec,
    });
  } catch (err) {
    return res.status(500).json({
      detail: `Cloud Img2Img failed: ${err?.message || String(err)}`,
    });
  }
}
