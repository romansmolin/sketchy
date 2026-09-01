import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { EditProject, EditVersion } from '../../../model/types'
import { AppError } from '@/shared/errors/app-error'

@injectable()
export class GetProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    /** Missing and foreign projects are both 404 — existence is not leaked. */
    async execute(
        userId: string,
        projectId: string,
    ): Promise<{ project: EditProject; versions: EditVersion[] }> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const versions = await this.repo.findVersionsByProjectId(projectId)
        return { project, versions }
    }
}
