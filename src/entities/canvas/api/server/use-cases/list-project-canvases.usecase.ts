import { inject, injectable } from 'inversify'
import type { ICanvasRepository } from '../interfaces/canvas-repository.interface'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import {
    assertProjectOwner,
    listProjectImages,
    toCanvasSummary,
    type ProjectCanvasImage,
    type ProjectCanvasSummary,
} from '../lib/project-canvas-access'

export interface ProjectCanvasesResult {
    /** Primary canvas first. Empty for projects that never opened the canvas editor. */
    canvases: ProjectCanvasSummary[]
    /** Latest completed project version with an image; seeds the first canvas. */
    baseImage: ProjectCanvasImage | null
    images: ProjectCanvasImage[]
}

@injectable()
export class ListProjectCanvasesUseCase {
    constructor(
        @inject('ICanvasRepository') private canvasRepo: ICanvasRepository,
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
    ) {}

    async execute(userId: string, projectId: string): Promise<ProjectCanvasesResult> {
        await assertProjectOwner(this.projectRepo, userId, projectId)
        const [canvases, images] = await Promise.all([
            this.canvasRepo.listByProjectId(projectId),
            listProjectImages(this.projectRepo, projectId),
        ])
        return { canvases: canvases.map(toCanvasSummary), baseImage: images.at(-1) ?? null, images }
    }
}
