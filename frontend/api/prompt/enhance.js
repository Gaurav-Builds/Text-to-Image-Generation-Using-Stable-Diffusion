import { enhancePromptText } from '../_shared.js';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ detail: 'Method not allowed' });
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const prompt = (body.prompt || '').trim();
  if (!prompt) {
    return res.status(400).json({ detail: 'Prompt cannot be empty.' });
  }
  return res.status(200).json({
    original_prompt: prompt,
    enhanced_prompt: enhancePromptText(prompt, body.style_id),
  });
}
