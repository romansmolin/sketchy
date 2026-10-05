import { inject, injectable } from 'inversify'
import type { ICanvasRepository } from '../interfaces/canvas-repository.interface'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { CanvasDocument } from '../../../model/types'
import { parseCanvasDocument } from '../../../model/canvas-document.schema'
import { assertProjectOwner, listProjectImages, type ProjectCanvasImage } from '../lib/project-canvas-access'

export type ProjectCanvasBaseImage = ProjectCanvasImage

export interface ProjectCanvasResult {
    document: CanvasDocument | null
    /** Latest completed project version with an image; seeds a new canvas. */
    baseImage: ProjectCanvasBaseImage | null
    /** Every completed version with an image, oldest first (images the canvas may use). */
    images: ProjectCanvasBaseImage[]
}

/** Legacy single-canvas read: the project's primary canvas. */
@injectable()
export class GetProjectCanvasUseCase {
    constructor(
        @inject('ICanvasRepository') private canvasRepo: ICanvasRepository,
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
    ) {}

    async execute(userId: string, projectId: string): Promise<ProjectCanvasResult> {
        await assertProjectOwner(this.projectRepo, userId, projectId)

        const [primary, images] = await Promise.all([
            this.canvasRepo.findPrimary(projectId),
            listProjectImages(this.projectRepo, projectId),
        ])

        let document: CanvasDocument | null = null
        if (primary) {
            document = parseCanvasDocument(primary.document)
            if (!document) {
                console.warn(`Stored canvas for project ${projectId} is invalid; ignoring it`)
            }
        }

        return { document, baseImage: images.at(-1) ?? null, images }
    }
}
