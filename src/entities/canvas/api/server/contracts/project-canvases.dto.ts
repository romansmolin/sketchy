import { z } from 'zod'
import { canvasDocumentSchema } from '../../../model/canvas-document.schema'
import { CANVAS_PRESETS } from '../../../model/canvas-presets'

const canvasNameSchema = z.string().trim().min(1).max(80)

export const createProjectCanvasSchema = z.object({
    name: canvasNameSchema,
    document: canvasDocumentSchema,
})

export const saveCanvasSchema = z.object({
    document: canvasDocumentSchema,
    name: canvasNameSchema.optional(),
})

export const generateCreativeSeriesSchema = z.object({
    /** Client-generated idempotency key: one per paid attempt, reused only for retries of it. */
    requestId: z.string().uuid(),
    sourceVersionId: z.string().min(1).max(100),
    presetIds: z.array(z.string().min(1).max(100)).min(1).max(CANVAS_PRESETS.length),
    templateId: z.string().min(1).max(100).nullish(),
    /** Canvas whose texts (and layout, without a template) the series reuses. */
    baseCanvasId: z.string().min(1).max(100).nullish(),
    /** Slot texts for template creatives (e.g. the headline typed in the Social formats tool). */
    texts: z
        .object({
            headline: z.string().trim().max(200).optional(),
            subtitle: z.string().trim().max(200).optional(),
            cta: z.string().trim().max(200).optional(),
        })
        .optional(),
})

export type CreateProjectCanvasDto = z.infer<typeof createProjectCanvasSchema>
export type SaveCanvasDto = z.infer<typeof saveCanvasSchema>
export type GenerateCreativeSeriesDto = z.infer<typeof generateCreativeSeriesSchema>
