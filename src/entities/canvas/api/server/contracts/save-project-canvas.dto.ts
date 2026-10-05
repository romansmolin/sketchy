import { z } from 'zod'
import { canvasDocumentSchema } from '../../../model/canvas-document.schema'

export const saveProjectCanvasSchema = z.object({
    document: canvasDocumentSchema,
})

export type SaveProjectCanvasDto = z.infer<typeof saveProjectCanvasSchema>
