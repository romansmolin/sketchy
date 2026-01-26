import { injectable, inject } from 'inversify'
import type { IGenerationRepository } from '../interfaces/generation-repository.interface'
import type { Generation } from '../../../model/types'

@injectable()
export class GetGenerationsUseCase {
    constructor(@inject('IGenerationRepository') private repo: IGenerationRepository) {}

    async execute(userId: string, limit = 10): Promise<Generation[]> {
        return await this.repo.findByUserId(userId, limit)
    }
}
