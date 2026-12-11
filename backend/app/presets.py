"""Curated style presets, negative prompt templates, sample prompts, and local prompt enhancer."""

from typing import Dict, List, Any, Optional

STYLE_PRESETS: List[Dict[str, Any]] = [
    {
        "id": "none",
        "name": "No Style (Raw)",
        "category": "Default",
        "accent": "#64748b",
        "prompt_template": "{prompt}",
        "negative_prompt": "",
        "preview_hint": "Uses your prompt directly without stylistic modifiers.",
    },
    {
        "id": "photorealistic",
        "name": "Photorealistic",
        "category": "Photography",
        "accent": "#38bdf8",
        "prompt_template": "ultra-detailed photograph of {prompt}, shot on 35mm lens, natural lighting, shallow depth of field, high dynamic range, crisp focus, 8k raw photo",
        "negative_prompt": "cartoon, anime, painting, illustration, 3d render, plastic skin, blurry, lowres, watermark, text, deformed",
        "preview_hint": "DSLR 35mm realism with natural lighting and crisp texture.",
    },
    {
        "id": "cinematic",
        "name": "Cinematic Film",
        "category": "Photography",
        "accent": "#f59e0b",
        "prompt_template": "cinematic film still of {prompt}, anamorphic lens, dramatic volumetric lighting, teal and amber color grading, atmospheric depth, movie scene, 4k",
        "negative_prompt": "amateur photo, flat lighting, overexposed, cartoonish, blurry, low quality, text, watermark, logo",
        "preview_hint": "Dramatic film-still lighting and anamorphic color grading.",
    },
    {
        "id": "anime",
        "name": "Anime / Studio Art",
        "category": "Illustration",
        "accent": "#ec4899",
        "prompt_template": "masterpiece anime illustration of {prompt}, vibrant cel shading, expressive linework, luminous sky, Studio Ghibli and Makoto Shinkai inspired, highly detailed",
        "negative_prompt": "3d, photorealistic, grainy, muddy colors, deformed anatomy, extra limbs, blurry, lowres, text, signature",
        "preview_hint": "Expressive anime brushwork with vivid lighting and clean lines.",
    },
    {
        "id": "cyberpunk",
        "name": "Cyberpunk Neon",
        "category": "Sci-Fi",
        "accent": "#a855f7",
        "prompt_template": "cyberpunk futuristic scene of {prompt}, rain-slicked neon reflections, magenta and cyan glow, dense sci-fi atmosphere, Blade Runner aesthetic, ultra detailed",
        "negative_prompt": "daylight pastoral, washed out, blurry, low resolution, watermark, text, dull colors, deformed",
        "preview_hint": "Moody neon-lit futuristic sci-fi aesthetics.",
    },
    {
        "id": "oil-painting",
        "name": "Classic Oil Painting",
        "category": "Fine Art",
        "accent": "#d97706",
        "prompt_template": "museum-quality oil painting of {prompt}, rich impasto brushstrokes, chiaroscuro lighting, canvas texture, classical fine art composition, masterful color harmony",
        "negative_prompt": "photograph, digital vector, flat shading, neon, blurry, lowres, text, frame, watermark",
        "preview_hint": "Textured canvas brushstrokes with gallery-grade lighting.",
    },
    {
        "id": "watercolor",
        "name": "Watercolor Sketch",
        "category": "Fine Art",
        "accent": "#14b8a6",
        "prompt_template": "delicate watercolor painting of {prompt}, soft pigment washes, cold-press cotton paper texture, ink contour accents, airy luminous palette, artistic illustration",
        "negative_prompt": "3d render, heavy dark outlines, photo, muddy colors, lowres, blurry, watermark, text",
        "preview_hint": "Soft translucent washes on textured paper.",
    },
    {
        "id": "3d-render",
        "name": "3D Octane Render",
        "category": "3D & CGI",
        "accent": "#6366f1",
        "prompt_template": "stunning 3D render of {prompt}, Unreal Engine 5, Octane Render, global illumination, physically based materials, subsurface scattering, studio rim light, 8k",
        "negative_prompt": "2d sketch, flat drawing, low poly, noisy, blurry, bad lighting, text, watermark",
        "preview_hint": "Physically based CGI lighting and sculptural materials.",
    },
    {
        "id": "fantasy-concept",
        "name": "Fantasy Concept Art",
        "category": "Illustration",
        "accent": "#10b981",
        "prompt_template": "epic fantasy concept art of {prompt}, matte painting, sweeping atmospheric perspective, mystical light rays, intricate environmental storytelling, trending on ArtStation",
        "negative_prompt": "modern buildings, photograph, dull composition, blurry, low quality, watermark, text, deformed",
        "preview_hint": "Grand world-building matte painting aesthetic.",
    },
    {
        "id": "minimalist-vector",
        "name": "Minimalist Editorial",
        "category": "Design",
        "accent": "#f43f5e",
        "prompt_template": "clean minimalist editorial illustration of {prompt}, bold geometric shapes, balanced negative space, curated modern color palette, crisp graphic design",
        "negative_prompt": "cluttered, noisy, photo, grainy, realistic wrinkles, watermark, text, blurry",
        "preview_hint": "Modern editorial graphics with crisp geometric composition.",
    },
]

NEGATIVE_PROMPT_TEMPLATES: List[Dict[str, str]] = [
    {
        "id": "general-quality",
        "name": "General Quality Guard",
        "text": "blurry, lowres, worst quality, low quality, jpeg artifacts, watermark, signature, text, cropped, out of frame, noise, grainy",
    },
    {
        "id": "portrait-anatomy",
        "name": "Portrait & Anatomy Fix",
        "text": "deformed, mutated, bad anatomy, extra fingers, missing fingers, extra limbs, asymmetric eyes, disfigured face, uncanny, blurry, lowres, watermark",
    },
    {
        "id": "photoreal-clean",
        "name": "Photorealism Filter",
        "text": "cartoon, anime, 3d render, cgi, illustration, painting, drawing, plastic texture, oversaturated, artificial lighting, watermark, text, blurry",
    },
    {
        "id": "art-clean",
        "name": "Clean Artwork Filter",
        "text": "photo, photorealistic, muddy colors, messy lines, amateur sketch, low contrast, watermark, signature, logo, text, frame, border",
    },
    {
        "id": "no-text-artifacts",
        "name": "No Text / Watermarks",
        "text": "text, typography, letters, caption, subtitle, logo, watermark, signature, username, stamp, border, frame",
    },
]

SAMPLE_PROMPTS: List[Dict[str, str]] = [
    {
        "label": "Astronaut in Botanical Greenhouse",
        "prompt": "an astronaut tending glowing bioluminescent orchids inside a glass conservatory on Mars, golden hour sunlight streaming through dust motes",
        "style_id": "cinematic",
    },
    {
        "label": "Kyoto Rainy Alleyway",
        "prompt": "a quiet traditional wooden alley in Kyoto at twilight after rain, warm paper lanterns reflecting on wet cobblestones",
        "style_id": "photorealistic",
    },
    {
        "label": "Floating Library Island",
        "prompt": "an ancient floating library island suspended above clouds with waterfalls cascading into the sky, tiny wooden airships docking",
        "style_id": "anime",
    },
    {
        "label": "Cybernetic Owl Portrait",
        "prompt": "a mechanical brass and sapphire owl perched on a neon-lit rooftop overlooking a futuristic metropolis at night",
        "style_id": "cyberpunk",
    },
    {
        "label": "Alpine Coffee Cabin",
        "prompt": "a cozy timber cabin beside a crystal mountain lake at sunrise, gentle mist rising from the water, autumn pine forest",
        "style_id": "oil-painting",
    },
]


def get_style_by_id(style_id: Optional[str]) -> Dict[str, Any]:
    """Return a style preset dict matching style_id, defaulting to 'none'."""
    if not style_id:
        return STYLE_PRESETS[0]
    for preset in STYLE_PRESETS:
        if preset["id"] == style_id:
            return preset
    return STYLE_PRESETS[0]


def apply_style_preset(
    prompt: str,
    negative_prompt: str,
    style_id: Optional[str],
    supports_negative: bool = True,
) -> tuple[str, str]:
    """Combine user prompt + negative prompt with the selected style preset."""
    preset = get_style_by_id(style_id)
    cleaned_prompt = prompt.strip()
    styled_prompt = preset["prompt_template"].format(prompt=cleaned_prompt)

    if not supports_negative:
        return styled_prompt, ""

    neg_parts: List[str] = []
    if negative_prompt and negative_prompt.strip():
        neg_parts.append(negative_prompt.strip())
    if preset.get("negative_prompt"):
        # Avoid duplicate phrases if user already pasted similar words
        existing_lower = (negative_prompt or "").lower()
        extra_tokens = [
            tok.strip()
            for tok in preset["negative_prompt"].split(",")
            if tok.strip() and tok.strip().lower() not in existing_lower
        ]
        if extra_tokens:
            neg_parts.append(", ".join(extra_tokens))

    return styled_prompt, ", ".join(neg_parts)


def enhance_prompt_text(prompt: str, style_id: Optional[str] = None) -> str:
    """Deterministically enrich a short user prompt with lighting, composition, and detail cues."""
    base = prompt.strip().rstrip(".")
    if not base:
        return ""

    lower = base.lower()
    additions: List[str] = []

    composition_terms = ("wide shot", "close-up", "portrait", "aerial", "composition", "framing", "perspective")
    lighting_terms = ("lighting", "light", "sunlight", "golden hour", "neon", "glow", "chiaroscuro", "shadows")
    quality_terms = ("detailed", "sharp", "8k", "4k", "intricate", "masterpiece", "high resolution")

    if not any(t in lower for t in composition_terms):
        additions.append("balanced rule-of-thirds composition")
    if not any(t in lower for t in lighting_terms):
        if style_id == "cyberpunk":
            additions.append("vivid neon rim lighting with atmospheric haze")
        elif style_id == "watercolor":
            additions.append("soft natural daylight and delicate tonal gradients")
        else:
            additions.append("dramatic natural lighting with rich depth and subtle shadows")
    if not any(t in lower for t in quality_terms):
        additions.append("intricate surface textures, sharp focus, high visual fidelity")

    if not additions:
        return base
    return f"{base}, " + ", ".join(additions)
