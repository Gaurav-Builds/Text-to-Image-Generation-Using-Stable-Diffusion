export const CLOUD_MODELS = [
  {
    id: 'sdxl-base',
    repo_id: 'stabilityai/stable-diffusion-xl-base-1.0',
    name: 'Stable Diffusion XL 1.0',
    tag: 'Cloud · High Fidelity SDXL',
    description:
      'High-resolution 1024px latent diffusion checkpoint running on Hugging Face Cloud GPUs with full negative prompt & CFG control.',
    default_steps: 25,
    min_steps: 10,
    max_steps: 50,
    default_cfg: 7.5,
    min_cfg: 1.0,
    max_cfg: 15.0,
    default_width: 768,
    default_height: 768,
    max_dimension: 1024,
    supports_negative_prompt: true,
    vram_estimate_gb: 12.0,
    recommended_scheduler: 'dpmpp_2m_karras',
  },
  {
    id: 'flux-schnell',
    repo_id: 'black-forest-labs/FLUX.1-schnell',
    name: 'FLUX.1 Schnell (Fast)',
    tag: 'Cloud · Ultra-Fast 4 Steps',
    description:
      'State-of-the-art rectified flow transformer producing sharp lighting, typography, and photorealism in 4 steps on Cloud GPUs.',
    default_steps: 4,
    min_steps: 1,
    max_steps: 8,
    default_cfg: 0.0,
    min_cfg: 0.0,
    max_cfg: 5.0,
    default_width: 768,
    default_height: 768,
    max_dimension: 1024,
    supports_negative_prompt: false,
    vram_estimate_gb: 16.0,
    recommended_scheduler: 'euler_a',
  },
  {
    id: 'sd-3.5-large',
    repo_id: 'stabilityai/stable-diffusion-3.5-large',
    name: 'Stable Diffusion 3.5 Large',
    tag: 'Cloud · Flagship SD3.5',
    description:
      'Stability AI MMDiT architecture with superior prompt adherence, complex lighting, and crisp composition.',
    default_steps: 28,
    min_steps: 10,
    max_steps: 40,
    default_cfg: 7.0,
    min_cfg: 1.0,
    max_cfg: 12.0,
    default_width: 768,
    default_height: 768,
    max_dimension: 1024,
    supports_negative_prompt: true,
    vram_estimate_gb: 16.0,
    recommended_scheduler: 'dpmpp_2m_karras',
  },
  {
    id: 'sd-1.5',
    repo_id: 'stable-diffusion-v1-5/stable-diffusion-v1-5',
    name: 'Stable Diffusion v1.5',
    tag: 'Cloud · Classic SD 1.5',
    description:
      'The classic Stable Diffusion v1.5 latent diffusion checkpoint hosted via Hugging Face Inference.',
    default_steps: 25,
    min_steps: 10,
    max_steps: 50,
    default_cfg: 7.5,
    min_cfg: 1.0,
    max_cfg: 15.0,
    default_width: 512,
    default_height: 512,
    max_dimension: 768,
    supports_negative_prompt: true,
    vram_estimate_gb: 4.0,
    recommended_scheduler: 'dpmpp_2m_karras',
  },
];

export const DEFAULT_CLOUD_MODEL_ID = 'sdxl-base';

export const SCHEDULERS = [
  { id: 'dpmpp_2m_karras', name: 'DPM++ 2M Karras', description: 'Fast convergence and crisp details.' },
  { id: 'euler_a', name: 'Euler Ancestral (Euler a)', description: 'Creative, organic textures.' },
  { id: 'euler', name: 'Euler Discrete', description: 'Clean deterministic sampler.' },
  { id: 'ddim', name: 'DDIM', description: 'Classic deterministic denoising sampler.' },
  { id: 'unipc', name: 'UniPC Multistep', description: 'Fast high-order multistep solver.' },
];

export const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1 Square', width: 768, height: 768 },
  { id: '4:3', label: '4:3 Classic', width: 832, height: 640 },
  { id: '3:4', label: '3:4 Portrait', width: 640, height: 832 },
  { id: '16:9', label: '16:9 Widescreen', width: 896, height: 512 },
  { id: '9:16', label: '9:16 Vertical', width: 512, height: 896 },
  { id: '3:2', label: '3:2 Photo', width: 768, height: 512 },
];

export const STYLE_PRESETS = [
  {
    id: 'none',
    name: 'No Style (Raw)',
    category: 'Default',
    accent: '#64748b',
    prompt_template: '{prompt}',
    negative_prompt: '',
    preview_hint: 'Uses your prompt directly without stylistic modifiers.',
  },
  {
    id: 'photorealistic',
    name: 'Photorealistic',
    category: 'Photography',
    accent: '#38bdf8',
    prompt_template:
      'ultra-detailed photograph of {prompt}, shot on 35mm lens, natural lighting, shallow depth of field, high dynamic range, crisp focus, 8k raw photo',
    negative_prompt:
      'cartoon, anime, painting, illustration, 3d render, plastic skin, blurry, lowres, watermark, text, deformed',
    preview_hint: 'DSLR 35mm realism with natural lighting and crisp texture.',
  },
  {
    id: 'cinematic',
    name: 'Cinematic Film',
    category: 'Photography',
    accent: '#f59e0b',
    prompt_template:
      'cinematic film still of {prompt}, anamorphic lens, dramatic volumetric lighting, teal and amber color grading, atmospheric depth, movie scene, 4k',
    negative_prompt: 'amateur photo, flat lighting, overexposed, cartoonish, blurry, low quality, text, watermark, logo',
    preview_hint: 'Dramatic film-still lighting and anamorphic color grading.',
  },
  {
    id: 'anime',
    name: 'Anime / Studio Art',
    category: 'Illustration',
    accent: '#ec4899',
    prompt_template:
      'masterpiece anime illustration of {prompt}, vibrant cel shading, expressive linework, luminous sky, Studio Ghibli and Makoto Shinkai inspired, highly detailed',
    negative_prompt: '3d, photorealistic, grainy, muddy colors, deformed anatomy, extra limbs, blurry, lowres, text, signature',
    preview_hint: 'Expressive anime brushwork with vivid lighting and clean lines.',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    category: 'Sci-Fi',
    accent: '#a855f7',
    prompt_template:
      'cyberpunk futuristic scene of {prompt}, rain-slicked neon reflections, magenta and cyan glow, dense sci-fi atmosphere, Blade Runner aesthetic, ultra detailed',
    negative_prompt: 'daylight pastoral, washed out, blurry, low resolution, watermark, text, dull colors, deformed',
    preview_hint: 'Moody neon-lit futuristic sci-fi aesthetics.',
  },
  {
    id: 'oil-painting',
    name: 'Classic Oil Painting',
    category: 'Fine Art',
    accent: '#d97706',
    prompt_template:
      'museum-quality oil painting of {prompt}, rich impasto brushstrokes, chiaroscuro lighting, canvas texture, classical fine art composition, masterful color harmony',
    negative_prompt: 'photograph, digital vector, flat shading, neon, blurry, lowres, text, frame, watermark',
    preview_hint: 'Textured canvas brushstrokes with gallery-grade lighting.',
  },
  {
    id: 'watercolor',
    name: 'Watercolor Sketch',
    category: 'Fine Art',
    accent: '#14b8a6',
    prompt_template:
      'delicate watercolor painting of {prompt}, soft pigment washes, cold-press cotton paper texture, ink contour accents, airy luminous palette, artistic illustration',
    negative_prompt: '3d render, heavy dark outlines, photo, muddy colors, lowres, blurry, watermark, text',
    preview_hint: 'Soft translucent washes on textured paper.',
  },
  {
    id: '3d-render',
    name: '3D Octane Render',
    category: '3D & CGI',
    accent: '#6366f1',
    prompt_template:
      'stunning 3D render of {prompt}, Unreal Engine 5, Octane Render, global illumination, physically based materials, subsurface scattering, studio rim light, 8k',
    negative_prompt: '2d sketch, flat drawing, low poly, noisy, blurry, bad lighting, text, watermark',
    preview_hint: 'Physically based CGI lighting and sculptural materials.',
  },
  {
    id: 'fantasy-concept',
    name: 'Fantasy Concept Art',
    category: 'Illustration',
    accent: '#10b981',
    prompt_template:
      'epic fantasy concept art of {prompt}, matte painting, sweeping atmospheric perspective, mystical light rays, intricate environmental storytelling, trending on ArtStation',
    negative_prompt: 'modern buildings, photograph, dull composition, blurry, low quality, watermark, text, deformed',
    preview_hint: 'Grand world-building matte painting aesthetic.',
  },
  {
    id: 'minimalist-vector',
    name: 'Minimalist Editorial',
    category: 'Design',
    accent: '#f43f5e',
    prompt_template:
      'clean minimalist editorial illustration of {prompt}, bold geometric shapes, balanced negative space, curated modern color palette, crisp graphic design',
    negative_prompt: 'cluttered, noisy, photo, grainy, realistic wrinkles, watermark, text, blurry',
    preview_hint: 'Modern editorial graphics with crisp geometric composition.',
  },
];

export const NEGATIVE_PROMPT_TEMPLATES = [
  {
    id: 'general-quality',
    name: 'General Quality Guard',
    text: 'blurry, lowres, worst quality, low quality, jpeg artifacts, watermark, signature, text, cropped, out of frame, noise, grainy',
  },
  {
    id: 'portrait-anatomy',
    name: 'Portrait & Anatomy Fix',
    text: 'deformed, mutated, bad anatomy, extra fingers, missing fingers, extra limbs, asymmetric eyes, disfigured face, uncanny, blurry, lowres, watermark',
  },
  {
    id: 'photoreal-clean',
    name: 'Photorealism Filter',
    text: 'cartoon, anime, 3d render, cgi, illustration, painting, drawing, plastic texture, oversaturated, artificial lighting, watermark, text, blurry',
  },
  {
    id: 'art-clean',
    name: 'Clean Artwork Filter',
    text: 'photo, photorealistic, muddy colors, messy lines, amateur sketch, low contrast, watermark, signature, logo, text, frame, border',
  },
  {
    id: 'no-text-artifacts',
    name: 'No Text / Watermarks',
    text: 'text, typography, letters, caption, subtitle, logo, watermark, signature, username, stamp, border, frame',
  },
];

export const SAMPLE_PROMPTS = [
  {
    label: 'Astronaut in Botanical Greenhouse',
    prompt:
      'an astronaut tending glowing bioluminescent orchids inside a glass conservatory on Mars, golden hour sunlight streaming through dust motes',
    style_id: 'cinematic',
  },
  {
    label: 'Kyoto Rainy Alleyway',
    prompt:
      'a quiet traditional wooden alley in Kyoto at twilight after rain, warm paper lanterns reflecting on wet cobblestones',
    style_id: 'photorealistic',
  },
  {
    label: 'Floating Library Island',
    prompt:
      'an ancient floating library island suspended above clouds with waterfalls cascading into the sky, tiny wooden airships docking',
    style_id: 'anime',
  },
  {
    label: 'Cybernetic Owl Portrait',
    prompt:
      'a mechanical brass and sapphire owl perched on a neon-lit rooftop overlooking a futuristic metropolis at night',
    style_id: 'cyberpunk',
  },
  {
    label: 'Alpine Coffee Cabin',
    prompt:
      'a cozy timber cabin beside a crystal mountain lake at sunrise, gentle mist rising from the water, autumn pine forest',
    style_id: 'oil-painting',
  },
];

export function applyStylePreset(prompt, negativePrompt, styleId, supportsNegative = true) {
  const preset = STYLE_PRESETS.find((s) => s.id === styleId) || STYLE_PRESETS[0];
  const effectivePrompt = preset.prompt_template.replace('{prompt}', (prompt || '').trim());
  if (!supportsNegative) {
    return { effectivePrompt, effectiveNegative: '' };
  }
  const negParts = [];
  if (negativePrompt && negativePrompt.trim()) {
    negParts.push(negativePrompt.trim());
  }
  if (preset.negative_prompt) {
    const existingLower = (negativePrompt || '').toLowerCase();
    const extra = preset.negative_prompt
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !existingLower.includes(s.toLowerCase()));
    if (extra.length) negParts.push(extra.join(', '));
  }
  return { effectivePrompt, effectiveNegative: negParts.join(', ') };
}

export function enhancePromptText(prompt, styleId = null) {
  const base = (prompt || '').trim().replace(/\.+$/, '');
  if (!base) return '';
  const lower = base.toLowerCase();
  const additions = [];
  if (!['wide shot', 'close-up', 'portrait', 'aerial', 'composition', 'framing', 'perspective'].some((t) => lower.includes(t))) {
    additions.push('balanced rule-of-thirds composition');
  }
  if (!['lighting', 'light', 'sunlight', 'golden hour', 'neon', 'glow', 'chiaroscuro', 'shadows'].some((t) => lower.includes(t))) {
    if (styleId === 'cyberpunk') additions.push('vivid neon rim lighting with atmospheric haze');
    else if (styleId === 'watercolor') additions.push('soft natural daylight and delicate tonal gradients');
    else additions.push('dramatic natural lighting with rich depth and subtle shadows');
  }
  if (!['detailed', 'sharp', '8k', '4k', 'intricate', 'masterpiece', 'high resolution'].some((t) => lower.includes(t))) {
    additions.push('intricate surface textures, sharp focus, high visual fidelity');
  }
  return additions.length ? `${base}, ${additions.join(', ')}` : base;
}

export function resolveHfToken(req) {
  const headerToken = req.headers?.['x-hf-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  if (process.env.HF_TOKEN && process.env.HF_TOKEN.trim()) {
    return process.env.HF_TOKEN.trim();
  }
  return null;
}
