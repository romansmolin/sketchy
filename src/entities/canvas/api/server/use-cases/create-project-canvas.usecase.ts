import { inject, injectable } from 'inversify'
import type { ICanvasRepository } from '../interfaces/canvas-repository.interface'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { CANVAS_MAX_CANVASES_PER_PROJECT } from '@/shared/config/canvas-pricing.config'
import { assertProjectOwner, toCanvasSummary, type ProjectCanvasSummary } from '../lib/project-canvas-access'
import { validateCanvasDocument } from '../lib/validate-canvas-document'

export interface CreateProjectCanvasInput {
    name: string
    document: unknown
}

/** Adds one canvas (first canvas of a project, or a duplicate) after the existing ones. */
@injectable()
export class CreateProjectCanvasUseCase {
    constructor(
        @inject('ICanvasRepository') private canvasRepo: ICanvasRepository,
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
    ) {}

    async execute(userId: string, projectId: string, input: CreateProjectCanvasInput): Promise<ProjectCanvasSummary> {
        await assertProjectOwner(this.projectRepo, userId, projectId)
        const document = await validateCanvasDocument(this.projectRepo, projectId, input.document)

        const count = await this.canvasRepo.countByProjectId(projectId)
        if (count >= CANVAS_MAX_CANVASES_PER_PROJECT) {
            throw AppError.validationError(`A project can have at most ${CANVAS_MAX_CANVASES_PER_PROJECT} canvases`)
        }

        const [created] = await this.canvasRepo.createMany(projectId, [{ name: input.name, document }])
        return toCanvasSummary(created)
    }
}
