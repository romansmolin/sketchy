import { injectable, inject } from 'inversify'
import type { IGenerationRepository } from '../interfaces/generation-repository.interface'
import type { Generation } from '../../../model/types'
import { AppError } from '@/shared/errors/app-error'

@injectable()
export class GetGenerationUseCase {
    constructor(@inject('IGenerationRepository') private repo: IGenerationRepository) {}

    /**
     * Returns a single generation the user owns. A missing row and a row owned by
     * someone else are both reported as "not found" so ownership is not leaked.
     */
    async execute(userId: string, generationId: string): Promise<Generation> {
        const generation = await this.repo.findById(generationId)

        if (!generation || generation.userId !== userId) {
            throw AppError.notFoundError('Generation not found')
        }

        return generation
    }
}
