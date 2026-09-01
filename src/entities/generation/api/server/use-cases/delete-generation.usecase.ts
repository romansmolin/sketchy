import { injectable, inject } from 'inversify'
import type { IGenerationRepository } from '../interfaces/generation-repository.interface'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { AppError } from '@/shared/errors/app-error'

@injectable()
export class DeleteGenerationUseCase {
    constructor(@inject('IGenerationRepository') private repo: IGenerationRepository) {}

    /**
     * Permanently removes a generation the user owns: its stored input/output
     * files and the database row. The spend transaction is kept (its
     * `generationId` is nulled by the schema) so the credit history stays intact.
     */
    async execute(userId: string, generationId: string): Promise<void> {
        const generation = await this.repo.findById(generationId)

        if (!generation || generation.userId !== userId) {
            throw AppError.notFoundError('Generation not found')
        }

        await LocalStorage.deleteGeneration(userId, generationId)
        await this.repo.delete(generationId)
    }
}
