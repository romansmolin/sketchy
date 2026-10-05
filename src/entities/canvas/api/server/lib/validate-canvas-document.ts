import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { canvasDocumentSchema } from '../../../model/canvas-document.schema'
import type { CanvasDocument } from '../../../model/types'
import { assertCanvasImagesBelongToProject } from './assert-canvas-images'

export const CANVAS_MAX_DOCUMENT_BYTES = 512 * 1024

/** Schema, size and image ownership checks every stored canvas document must pass. */
export async function validateCanvasDocument(
    projectRepo: IEditProjectRepository,
    projectId: string,
    input: unknown,
): Promise<CanvasDocument> {
    const parsed = canvasDocumentSchema.safeParse(input)
    if (!parsed.success) {
        throw AppError.validationError(parsed.error.issues[0]?.message ?? 'Invalid canvas document')
    }
    const document = parsed.data

    const bytes = new TextEncoder().encode(JSON.stringify(document)).byteLength
    if (bytes > CANVAS_MAX_DOCUMENT_BYTES) {
        throw AppError.validationError('Canvas document is too large')
    }

    await assertCanvasImagesBelongToProject(projectRepo, projectId, document)
    return document
}
