import {
  ASPECT_RATIOS,
  CLOUD_MODELS,
  DEFAULT_CLOUD_MODEL_ID,
  NEGATIVE_PROMPT_TEMPLATES,
  SAMPLE_PROMPTS,
  SCHEDULERS,
  STYLE_PRESETS,
} from './_shared.js';

export default function handler(req, res) {
  res.status(200).json({
    models: CLOUD_MODELS,
    schedulers: SCHEDULERS,
    aspect_ratios: ASPECT_RATIOS,
    style_presets: STYLE_PRESETS,
    negative_templates: NEGATIVE_PROMPT_TEMPLATES,
    sample_prompts: SAMPLE_PROMPTS,
    default_model_id: DEFAULT_CLOUD_MODEL_ID,
  });
}
