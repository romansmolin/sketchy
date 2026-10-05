import { inject, injectable } from 'inversify'
import type { ICanvasRepository } from '../interfaces/canvas-repository.interface'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { assertProjectOwner } from '../lib/project-canvas-access'

@injectable()
export class DeleteProjectCanvasUseCase {
    constructor(
        @inject('ICanvasRepository') private canvasRepo: ICanvasRepository,
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
    ) {}

    /** The last canvas of a project cannot be deleted (delete the project instead). */
    async execute(userId: string, projectId: string, canvasId: string): Promise<void> {
        await assertProjectOwner(this.projectRepo, userId, projectId)

        const canvas = await this.canvasRepo.findById(projectId, canvasId)
        if (!canvas) throw AppError.notFoundError('Canvas not found')

        const count = await this.canvasRepo.countByProjectId(projectId)
        if (count <= 1) throw AppError.validationError('A project needs at least one canvas')

        await this.canvasRepo.delete(projectId, canvasId)
    }
}
