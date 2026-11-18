/**
 * Catalog of image-generation styles.
 *
 * Styles are code, not data: adding one is an edit here, no migration. The
 * `image_generation.style` column is a free-text string; `id` values below are
 * the allowed set. `prompt` is sent to the image model as the transform
 * instruction.
 */

export const DEFAULT_STYLE_COST = 10

/**
 * Deterministic post-processing applied to the model output. Some looks (blocky
 * pixel art) the image model will not reliably produce on photos of people, so
 * we enforce them in code after generation.
 */
export type StylePostProcess = 'pixelate'

export type GenerationStyleId =
    | 'comics'
    | 'drawing'
    | 'watercolor'
    | 'oil-painting'
    | 'anime'
    | 'pixel-art'
    | '3d-render'
    | 'pop-art'
    | 'noir'
    | 'ink-sketch'
    | 'low-poly'
    | 'cyberpunk'

export type GenerationStyleDef = {
    id: GenerationStyleId
    label: string
    description: string
    /** Transform instruction sent to the image model. */
    prompt: string
    costCredits: number
    /** Static preview served from `public/`. */
    previewUrl: string
    /** Deterministic post-processing applied to the model output, if any. */
    postProcess?: StylePostProcess
}

const style = (
    id: GenerationStyleId,
    label: string,
    description: string,
    prompt: string,
    postProcess?: StylePostProcess,
): GenerationStyleDef => ({
    id,
    label,
    description,
    prompt,
    costCredits: DEFAULT_STYLE_COST,
    previewUrl: `/style-previews/${id}.jpg`,
    ...(postProcess ? { postProcess } : {}),
})

export const GENERATION_STYLES: readonly GenerationStyleDef[] = [
    style(
        'comics',
        'Comics',
        'Bold outlines & flat color',
        'Transform this image into a vibrant comic book illustration with bold black outlines, flat cel shading, halftone dot shading, and saturated colors. Keep the composition and subject recognizable.',
    ),
    style(
        'drawing',
        'Pencil drawing',
        'Graphite sketch with clean linework',
        'Transform this image into a detailed graphite pencil drawing on white paper, with clean confident linework, cross-hatching for shadow, and soft shading. Preserve the composition and likeness.',
    ),
    style(
        'watercolor',
        'Watercolor',
        'Soft washes & bleeding edges',
        'Transform this image into a loose watercolor painting with translucent washes, soft bleeding edges, visible paper texture, and gentle color pooling. Keep the subject and layout intact.',
    ),
    style(
        'oil-painting',
        'Oil painting',
        'Thick impasto brushwork',
        'Transform this image into a classical oil painting with thick visible impasto brush strokes, rich layered color, warm lighting, and a canvas texture. Preserve the composition and subject.',
    ),
    style(
        'anime',
        'Anime',
        'Cel-shaded anime look',
        'Transform this image into a modern anime illustration: clean line art, cel shading, large expressive eyes where faces are present, vibrant but soft color palette, and a subtle rim light. Keep the pose and framing.',
    ),
    style(
        'pixel-art',
        'Pixel art',
        '16-bit game sprite',
        'Redraw this as retro 16-bit video game pixel art: a low-resolution game sprite illustration, not a photograph. Simplify into large flat blocks of color with a limited retro palette, hard edges, and bold readable shapes; drop fine detail, pores, and photographic texture.',
        'pixelate',
    ),
    style(
        '3d-render',
        '3D render',
        'Stylized CGI look',
        'Redraw this as an illustrated 3D animated character, like a screenshot from a Pixar or DreamWorks animated movie — this is a cartoon illustration, not a photograph. Enlarge the eyes slightly, simplify and smooth the facial features into a clean animated-character design, give the skin a matte clay-like CGI material with soft toon shading and no visible pores or photographic texture, use bright three-point studio lighting, and blur the background softly.',
    ),
    style(
        'pop-art',
        'Pop art',
        'Warhol-style high contrast',
        'Transform this image into a pop art screenprint with high-contrast posterized color blocks, bold complementary hues, heavy black contours, and a Ben-Day dot pattern. Keep the subject centered and recognizable.',
    ),
    style(
        'noir',
        'Film noir',
        'High-contrast black & white',
        'Transform this image into a dramatic black-and-white film noir photograph with deep blacks, hard directional key light, long shadows, heavy grain, and a moody cinematic mood. Preserve the composition.',
    ),
    style(
        'ink-sketch',
        'Ink sketch',
        'Brush & ink illustration',
        'Transform this image into a black ink illustration: expressive brush strokes, bold spot blacks, minimal hatching, high contrast, and plenty of white space, like an editorial pen-and-ink drawing. Keep the subject clear.',
    ),
    style(
        'low-poly',
        'Low poly',
        'Faceted geometric shapes',
        'Completely re-render this as a low-poly 3D artwork, like a faceted gemstone or a Blender low-poly render. Rebuild every surface out of large, clearly visible flat triangular facets, each facet a single flat-shaded solid color with a hard edge against its neighbors — no smooth gradients or photographic texture should remain anywhere. Keep the overall silhouette recognizable.',
    ),
    style(
        'cyberpunk',
        'Cyberpunk',
        'Neon-lit futuristic grade',
        'Transform this image into a cyberpunk scene: teal and magenta neon lighting, wet reflective surfaces, atmospheric haze, holographic accents, and a dark high-contrast color grade. Preserve the subject and layout.',
    ),
] as const

export const GENERATION_STYLE_IDS: readonly string[] = GENERATION_STYLES.map((s) => s.id)

export const getGenerationStyle = (id: string): GenerationStyleDef | undefined =>
    GENERATION_STYLES.find((s) => s.id === id)

export const isGenerationStyleId = (id: string): id is GenerationStyleId =>
    GENERATION_STYLE_IDS.includes(id)
