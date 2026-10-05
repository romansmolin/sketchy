import { z } from 'zod'
import {
    backgroundSchema,
    hexColorSchema,
    imageCropSchema,
    textBackgroundSchema,
    textShadowSchema,
    textStrokeSchema,
} from '../canvas-document.schema'
import type { CanvasTemplate } from './types'

const fraction = z.number().finite().min(0).max(1)

const boxSchema = z.object({
    x: fraction,
    y: fraction,
    width: fraction.positive(),
    height: fraction.positive(),
})

const imageLayerSchema = z.object({
    kind: z.literal('image'),
    binding: z.object({ type: z.literal('image'), role: z.enum(['primary-image', 'logo']) }),
    box: boxSchema,
    fit: z.enum(['cover', 'contain']).optional(),
    crop: imageCropSchema.optional(),
    opacity: fraction.optional(),
    optional: z.boolean().optional(),
})

const textLayerSchema = z.object({
    kind: z.literal('text'),
    binding: z
        .object({
            type: z.literal('text'),
            role: z.enum(['headline', 'subtitle', 'cta', 'top-text', 'bottom-text']),
        })
        .optional(),
    box: boxSchema,
    anchor: z.enum(['top', 'center', 'bottom']).optional(),
    defaultText: z.string().min(1).max(2000),
    style: z.object({
        fontFamily: z.enum(['sans', 'serif', 'mono', 'display']),
        fontSize: z.number().finite().min(1).max(1000),
        fontWeight: z.union([z.literal(400), z.literal(700)]),
        align: z.enum(['left', 'center', 'right']),
        fill: hexColorSchema,
        lineHeight: z.number().finite().min(0.5).max(5),
        textTransform: z.enum(['none', 'uppercase']).optional(),
        stroke: textStrokeSchema.optional(),
        shadow: textShadowSchema.optional(),
        background: textBackgroundSchema.optional(),
    }),
    optional: z.boolean().optional(),
})

const layoutSchema = z.object({
    background: backgroundSchema,
    layers: z.array(z.discriminatedUnion('kind', [imageLayerSchema, textLayerSchema])).max(50),
})

/** Validates template data (built-in now; server-provided templates later use the same shape). */
export const canvasTemplateSchema = z.object({
    id: z.string().min(1).max(100),
    version: z.literal(1),
    name: z.string().min(1).max(100),
    description: z.string().max(500),
    category: z.enum(['banner', 'thumbnail', 'meme']),
    defaultPresetId: z.string().min(1),
    layouts: z.object({
        landscape: layoutSchema,
        square: layoutSchema.optional(),
        portrait: layoutSchema.optional(),
    }),
})

// Compile-time guard: the schema and the hand-written types must stay in sync.
type SchemaTemplate = z.infer<typeof canvasTemplateSchema>
type AssertAssignable<T extends U, U> = T
export type _TemplateSchemaMatchesType = AssertAssignable<SchemaTemplate, CanvasTemplate>
export type _TemplateTypeMatchesSchema = AssertAssignable<CanvasTemplate, SchemaTemplate>

export function parseCanvasTemplate(input: unknown): CanvasTemplate | null {
    const result = canvasTemplateSchema.safeParse(input)
    return result.success ? result.data : null
}
