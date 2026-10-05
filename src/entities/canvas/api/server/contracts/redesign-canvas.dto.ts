import { z } from 'zod'

/** ~3 MB of PNG; the client sends a render capped at 1024px on the long side. */
export const CANVAS_REDESIGN_MAX_PREVIEW_BASE64 = 4_000_000

export const redesignCanvasSchema = z.object({
    requestId: z.string().uuid(),
    /** Validated against the canvas schema in the use case. */
    document: z.unknown(),
    instruction: z.string().trim().max(500).optional(),
    preview: z.object({
        mimeType: z.literal('image/png'),
        data: z
            .string()
            .min(1)
            .max(CANVAS_REDESIGN_MAX_PREVIEW_BASE64, 'Preview image is too large')
            .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Preview must be base64'),
    }),
})

export type RedesignCanvasDto = z.infer<typeof redesignCanvasSchema>
