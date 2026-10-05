import { z } from 'zod'
import type { CanvasDocument } from './types'

export const CANVAS_MAX_ARTBOARD_SIDE = 8192
export const CANVAS_MAX_ELEMENTS = 200
export const CANVAS_MAX_ELEMENT_SIDE = 20000
export const CANVAS_MAX_NATURAL_SIDE = 100000

/** Ranges for the optional style fields; shared with the patch normalizers in `canvas-operations`. */
export const CANVAS_CROP_MAX_ZOOM = 10
export const CANVAS_TEXT_STYLE_LIMITS = {
    strokeWidth: 200,
    shadowBlur: 200,
    shadowOffset: 1000,
    backgroundPadding: 500,
    backgroundRadius: 500,
} as const

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected #rrggbb color')

const finiteNumber = z.number().finite()

const httpsUrlSchema = z
    .string()
    .max(2048)
    .refine((value) => {
        try {
            return new URL(value).protocol === 'https:'
        } catch {
            return false
        }
    }, 'Expected an https URL')

const elementBaseShape = {
    id: z.string().min(1).max(100),
    x: finiteNumber,
    y: finiteNumber,
    width: finiteNumber.positive().max(CANVAS_MAX_ELEMENT_SIDE),
    height: finiteNumber.positive().max(CANVAS_MAX_ELEMENT_SIDE),
    rotation: finiteNumber,
    opacity: finiteNumber.min(0).max(1),
    locked: z.boolean().optional(),
    slot: z.enum(['primary-image', 'logo', 'headline', 'subtitle', 'cta', 'top-text', 'bottom-text']).optional(),
}

export const imageSourceSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('project-version'), versionId: z.string().min(1) }),
    z.object({ kind: z.literal('upload'), assetKey: z.string().min(1) }),
])

const unitInterval = finiteNumber.min(0).max(1)

export const imageCropSchema = z.object({
    focusX: unitInterval,
    focusY: unitInterval,
    zoom: finiteNumber.min(1).max(CANVAS_CROP_MAX_ZOOM),
})

const imageElementSchema = z.object({
    ...elementBaseShape,
    type: z.literal('image'),
    src: httpsUrlSchema,
    source: imageSourceSchema,
    naturalWidth: finiteNumber.positive().max(CANVAS_MAX_NATURAL_SIDE),
    naturalHeight: finiteNumber.positive().max(CANVAS_MAX_NATURAL_SIDE),
    crop: imageCropSchema.optional(),
})

export const textStrokeSchema = z.object({
    color: hexColorSchema,
    width: finiteNumber.min(0).max(CANVAS_TEXT_STYLE_LIMITS.strokeWidth),
})

export const textShadowSchema = z.object({
    color: hexColorSchema,
    blur: finiteNumber.min(0).max(CANVAS_TEXT_STYLE_LIMITS.shadowBlur),
    offsetX: finiteNumber.min(-CANVAS_TEXT_STYLE_LIMITS.shadowOffset).max(CANVAS_TEXT_STYLE_LIMITS.shadowOffset),
    offsetY: finiteNumber.min(-CANVAS_TEXT_STYLE_LIMITS.shadowOffset).max(CANVAS_TEXT_STYLE_LIMITS.shadowOffset),
    opacity: unitInterval,
})

export const textBackgroundSchema = z.object({
    color: hexColorSchema,
    opacity: unitInterval,
    padding: finiteNumber.min(0).max(CANVAS_TEXT_STYLE_LIMITS.backgroundPadding),
    radius: finiteNumber.min(0).max(CANVAS_TEXT_STYLE_LIMITS.backgroundRadius),
})

const textElementSchema = z.object({
    ...elementBaseShape,
    type: z.literal('text'),
    text: z.string().max(2000),
    fontFamily: z.enum(['sans', 'serif', 'mono', 'display']),
    fontSize: finiteNumber.min(1).max(1000),
    fontWeight: z.union([z.literal(400), z.literal(700)]),
    align: z.enum(['left', 'center', 'right']),
    fill: hexColorSchema,
    lineHeight: finiteNumber.min(0.5).max(5),
    // Style fields added after v1 shipped: optional so stored documents keep loading.
    textTransform: z.enum(['none', 'uppercase']).optional(),
    stroke: textStrokeSchema.optional(),
    shadow: textShadowSchema.optional(),
    background: textBackgroundSchema.optional(),
})

export const backgroundSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('transparent') }),
    z.object({ type: z.literal('solid'), color: hexColorSchema }),
])

const canvasElementSchema = z.discriminatedUnion('type', [imageElementSchema, textElementSchema])

export const canvasDocumentSchema = z.object({
    version: z.literal(1),
    width: finiteNumber.min(1).max(CANVAS_MAX_ARTBOARD_SIDE),
    height: finiteNumber.min(1).max(CANVAS_MAX_ARTBOARD_SIDE),
    background: backgroundSchema,
    elements: z.array(canvasElementSchema).max(CANVAS_MAX_ELEMENTS),
    templateId: z.string().min(1).max(100).optional(),
})

// Compile-time guard: the schema and the hand-written types must stay in sync.
type SchemaDocument = z.infer<typeof canvasDocumentSchema>
type AssertAssignable<T extends U, U> = T
export type _CanvasSchemaMatchesType = AssertAssignable<SchemaDocument, CanvasDocument>
export type _CanvasTypeMatchesSchema = AssertAssignable<CanvasDocument, SchemaDocument>

export function parseCanvasDocument(input: unknown): CanvasDocument | null {
    const result = canvasDocumentSchema.safeParse(input)
    return result.success ? result.data : null
}
