import type { CanvasDocumentSummary } from '../../../model/summarize-canvas-document'

/**
 * Prompt for Canvas AI Redesign. Separate from the chat photo-edit prompt:
 * this one produces structured layout data, never images.
 */

const CREATIVE_DIRECTIONS = [
    'clean / minimal: generous whitespace, restrained palette, calm hierarchy',
    'bold / promotional: high contrast, oversized headline, strong focal point',
    'balanced / editorial: magazine-like grid, refined typography, clear reading order',
]

export const CANVAS_REDESIGN_SYSTEM_INSTRUCTION = `You are a professional visual designer.

Your task is to improve an existing design while preserving its intent and assets.
You receive the current design as structured JSON plus a rendered preview image.

Focus on:
- hierarchy
- composition
- spacing
- typography
- readability
- balance
- visual impact

Rules:
- The canvas size is fixed. Coordinates are artboard pixels; x/y is the top-left corner before rotation; rotation is degrees clockwise.
- Elements are listed in z-order: the first element is drawn at the bottom.
- Keep every image element (same id, type "image"). Never invent new images or new image ids. You may move, resize, reorder and change opacity of images; their aspect ratio is kept automatically.
- Text elements may be restyled, moved, resized, reordered, lightly rewritten, added or removed. New text elements need a new unique id.
- Preserve the meaning of the copy. Unless the user explicitly asks for a rewrite, never change prices, percentages, dates, numbers, product names, brand names or legal text.
- Elements marked "locked" must keep their position and size.
- Allowed values only: fontFamily "sans" | "serif" | "mono" | "display"; fontWeight 400 | 700; align "left" | "center" | "right"; colors "#rrggbb"; background type "transparent" | "solid".
- Do not invent unsupported element types (no shapes, badges, icons or SVG).
- Return a valid response matching the provided JSON schema. Do not return prose outside the required structured response.`

export function buildCanvasRedesignPrompt(input: {
    context: CanvasDocumentSummary
    instruction: string | null
    variantCount: number
}): string {
    const directions = CREATIVE_DIRECTIONS.slice(0, input.variantCount)
        .map((direction, index) => `${index + 1}. ${direction}`)
        .join('\n')
    const instruction = input.instruction?.trim() || 'General professional redesign.'

    return `Create exactly ${input.variantCount} redesign variants of this design.

The variants must follow clearly different creative directions, in this order:
${directions}
Each variant must be a substantially different composition, not the same layout with small offsets.

Canvas size: ${input.context.canvas.width} x ${input.context.canvas.height} px
Available fonts: sans, serif, mono (weights 400 and 700), display (a condensed poster font; use weight 400)
Supported element types: image, text
Supported backgrounds: transparent, solid color

User instruction: ${instruction}

Current design (CanvasDocument context):
${JSON.stringify(input.context)}`
}

const elementSchema = {
    type: 'object',
    properties: {
        id: { type: 'string' },
        type: { type: 'string', enum: ['image', 'text'] },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        rotation: { type: 'number' },
        opacity: { type: 'number' },
        text: { type: 'string' },
        fontFamily: { type: 'string', enum: ['sans', 'serif', 'mono', 'display'] },
        fontSize: { type: 'number' },
        fontWeight: { type: 'integer', enum: [400, 700] },
        align: { type: 'string', enum: ['left', 'center', 'right'] },
        fill: { type: 'string', description: '#rrggbb' },
        lineHeight: { type: 'number' },
    },
    required: ['id', 'type', 'x', 'y', 'width', 'height'],
}

/** JSON Schema for Gemini structured output (`responseJsonSchema`). One flat element shape. */
export const CANVAS_REDESIGN_RESPONSE_SCHEMA = {
    type: 'object',
    properties: {
        variants: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    title: { type: 'string', description: 'Short name of the direction, max 4 words' },
                    description: { type: 'string', description: 'One sentence about what changed' },
                    background: {
                        type: 'object',
                        properties: {
                            type: { type: 'string', enum: ['transparent', 'solid'] },
                            color: { type: 'string', description: '#rrggbb, required for solid' },
                        },
                        required: ['type'],
                    },
                    elements: { type: 'array', items: elementSchema },
                },
                required: ['title', 'background', 'elements'],
            },
        },
    },
    required: ['variants'],
}
