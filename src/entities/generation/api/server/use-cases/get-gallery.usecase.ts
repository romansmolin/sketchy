import { injectable, inject } from 'inversify'
import type { IGenerationRepository } from '../interfaces/generation-repository.interface'
import type { Generation } from '../../../model/types'

@injectable()
export class GetGalleryUseCase {
    constructor(@inject('IGenerationRepository') private repo: IGenerationRepository) {}

    async execute(userId: string, limit = 20, offset = 0): Promise<Generation[]> {
        return await this.repo.findGalleryByUserId(userId, limit, offset)
    }
}
