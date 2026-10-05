import { inject, injectable } from 'inversify'
import type { ICanvasRepository } from '../interfaces/canvas-repository.interface'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { CanvasDocument } from '../../../model/types'
import { AppError } from '@/shared/errors/app-error'
import { assertProjectOwner } from '../lib/project-canvas-access'
import { validateCanvasDocument } from '../lib/validate-canvas-document'

export { CANVAS_MAX_DOCUMENT_BYTES } from '../lib/validate-canvas-document'

export interface SaveProjectCanvasInput {
    document: unknown
    name?: string
}

@injectable()
export class SaveProjectCanvasUseCase {
    constructor(
        @inject('ICanvasRepository') private canvasRepo: ICanvasRepository,
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
    ) {}

    /**
     * Saves one canvas of the project. `canvasId` null targets the primary canvas (created when
     * missing) — the legacy single-canvas API.
     */
    async execute(
        userId: string,
        projectId: string,
        canvasId: string | null,
        input: SaveProjectCanvasInput,
    ): Promise<CanvasDocument> {
        await assertProjectOwner(this.projectRepo, userId, projectId)
        const document = await validateCanvasDocument(this.projectRepo, projectId, input.document)

        if (canvasId === null) {
            await this.canvasRepo.upsertPrimary(projectId, document)
            return document
        }

        const saved = await this.canvasRepo.update(projectId, canvasId, { document, name: input.name })
        if (!saved) throw AppError.notFoundError('Canvas not found')
        return document
    }
}
