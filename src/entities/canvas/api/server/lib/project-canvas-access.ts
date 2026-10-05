import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { parseCanvasDocument } from '../../../model/canvas-document.schema'
import type { CanvasDocument } from '../../../model/types'
import type { StoredCanvas } from '../interfaces/canvas-repository.interface'

export interface ProjectCanvasImage {
    versionId: string
    url: string
}

export interface ProjectCanvasSummary {
    id: string
    name: string
    position: number
    /** Null when the stored document no longer passes the schema. */
    document: CanvasDocument | null
    updatedAt: string
}

/** Missing and foreign projects are both 404 — existence is not leaked. */
export async function assertProjectOwner(
    projectRepo: IEditProjectRepository,
    userId: string,
    projectId: string,
): Promise<void> {
    const project = await projectRepo.findProjectById(projectId)
    if (!project || project.userId !== userId) {
        throw AppError.notFoundError('Project not found')
    }
}

/** Every completed version with an image, oldest first (the images a canvas may use). */
export async function listProjectImages(
    projectRepo: IEditProjectRepository,
    projectId: string,
): Promise<ProjectCanvasImage[]> {
    const versions = await projectRepo.findVersionsByProjectId(projectId)
    const images: ProjectCanvasImage[] = []
    for (const version of versions) {
        if (version.status === 'completed' && version.imageUrl) {
            images.push({ versionId: version.id, url: version.imageUrl })
        }
    }
    return images
}

export function toCanvasSummary(canvas: StoredCanvas): ProjectCanvasSummary {
    const document = parseCanvasDocument(canvas.document)
    if (!document) {
        console.warn(`Stored canvas ${canvas.id} of project ${canvas.projectId} is invalid; ignoring it`)
    }
    return {
        id: canvas.id,
        name: canvas.name,
        position: canvas.position,
        document,
        updatedAt: canvas.updatedAt.toISOString(),
    }
}
