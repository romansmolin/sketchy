import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { AppError } from '@/shared/errors/app-error'

@injectable()
export class DeleteProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    /**
     * Removes the project's stored images and the row (versions cascade;
     * credit transactions keep their history via SetNull).
     */
    async execute(userId: string, projectId: string): Promise<void> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const versions = await this.repo.findVersionsByProjectId(projectId)
        for (const version of versions) {
            if (version.imageUrl) {
                await LocalStorage.deleteObjectByUrl(version.imageUrl)
            }
        }

        await this.repo.deleteProject(projectId)
    }
}
