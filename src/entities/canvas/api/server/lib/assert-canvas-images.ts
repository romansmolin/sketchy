import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { CanvasDocument } from '../../../model/types'
import { AppError } from '@/shared/errors/app-error'

/**
 * Every image must reference a version of this project and use exactly that
 * version's stored URL, so documents can never point at arbitrary or foreign
 * URLs (the server may fetch these images later).
 */
export async function assertCanvasImagesBelongToProject(
    projectRepo: IEditProjectRepository,
    projectId: string,
    document: CanvasDocument,
): Promise<void> {
    const images = document.elements.filter((element) => element.type === 'image')
    if (images.length === 0) return

    const versions = await projectRepo.findVersionsByProjectId(projectId)
    const urlByVersionId = new Map<string, string>()
    for (const version of versions) {
        if (version.imageUrl) urlByVersionId.set(version.id, version.imageUrl)
    }

    for (const image of images) {
        if (image.source.kind !== 'project-version') {
            throw AppError.validationError('Unsupported image source')
        }
        const expectedUrl = urlByVersionId.get(image.source.versionId)
        if (!expectedUrl || expectedUrl !== image.src) {
            throw AppError.validationError('Image does not belong to this project')
        }
    }
}
