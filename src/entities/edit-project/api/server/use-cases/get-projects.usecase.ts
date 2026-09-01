import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { EditProjectListItem } from '../../../model/types'

@injectable()
export class GetProjectsUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    async execute(userId: string, limit = 20): Promise<EditProjectListItem[]> {
        return this.repo.findProjectsByUserId(userId, limit)
    }
}
