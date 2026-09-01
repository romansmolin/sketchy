import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { EditProject, EditVersion } from '../../../model/types'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { ImageProcessor } from '@/shared/lib/storage/image-processor'
import { AppError } from '@/shared/errors/app-error'

export interface CreateProjectInput {
    fileBuffer: Buffer
    filename: string
}

const projectNameFrom = (filename: string): string => {
    const base = filename.replace(/\.[^.]+$/, '').trim()
    return (base || 'Untitled edit').slice(0, 60)
}

const extensionFrom = (filename: string): string => {
    const ext = filename.split('.').pop()?.toLowerCase()
    if (ext === 'jpg' || ext === 'jpeg') return '.jpeg'
    return '.png'
}

@injectable()
export class CreateProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    /**
     * Creates a project from an upload. The uploaded image becomes the
     * completed root version (parent/prompt null, cost 0).
     */
    async execute(
        userId: string,
        input: CreateProjectInput,
    ): Promise<{ project: EditProject; version: EditVersion }> {
        const validation = await ImageProcessor.validateImage(input.fileBuffer)
        if (!validation.valid) {
            throw AppError.validationError('Invalid image', [
                { field: 'file', message: validation.error || 'Invalid image' },
            ])
        }

        const project = await this.repo.createProject(userId, projectNameFrom(input.filename))

        const version = await this.repo.createVersion({
            projectId: project.id,
            status: 'processing',
        })

        try {
            const imageUrl = await LocalStorage.saveProjectImage(
                userId,
                project.id,
                version.id,
                input.fileBuffer,
                extensionFrom(input.filename),
            )

            const completed = await this.repo.updateVersion(version.id, {
                status: 'completed',
                imageUrl,
            })

            return { project, version: completed }
        } catch (error) {
            // Storage failed: don't leave an orphaned project with a stuck
            // `processing` root version. Versions cascade with the project.
            await this.repo.deleteProject(project.id)
            throw error
        }
    }
}
