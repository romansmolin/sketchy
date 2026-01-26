import type {
    Generation,
    CreateGenerationInput,
    UpdateGenerationInput,
} from '../../../model/types'

export interface IGenerationRepository {
    create(input: CreateGenerationInput): Promise<Generation>
    findById(id: string): Promise<Generation | null>
    findByUserId(userId: string, limit?: number): Promise<Generation[]>
    findGalleryByUserId(userId: string, limit?: number, offset?: number): Promise<Generation[]>
    update(id: string, input: UpdateGenerationInput): Promise<Generation>
    delete(id: string): Promise<void>
}
