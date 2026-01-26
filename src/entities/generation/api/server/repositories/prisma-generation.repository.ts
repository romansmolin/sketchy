import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import { IGenerationRepository } from '../interfaces/generation-repository.interface'
import type { Generation, CreateGenerationInput, UpdateGenerationInput } from '../../../model/types'

@injectable()
export class PrismaGenerationRepository implements IGenerationRepository {
    async create(input: CreateGenerationInput): Promise<Generation> {
        const generation = await prisma.image_generation.create({
            data: {
                id: crypto.randomUUID(),
                userId: input.userId,
                style: input.style,
                status: 'processing',
                inputImageUrl: input.inputImageUrl || null,
                outputImageUrl: null,
                costCredits: input.costCredits || 0,
                errorMessage: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        })

        return this.mapToGeneration(generation)
    }

    async findById(id: string): Promise<Generation | null> {
        const generation = await prisma.image_generation.findUnique({
            where: { id },
        })

        return generation ? this.mapToGeneration(generation) : null
    }

    async findByUserId(userId: string, limit = 10): Promise<Generation[]> {
        const generations = await prisma.image_generation.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: limit,
        })

        return generations.map(this.mapToGeneration)
    }

    async findGalleryByUserId(
        userId: string,
        limit = 20,
        offset = 0,
    ): Promise<Generation[]> {
        const generations = await prisma.image_generation.findMany({
            where: {
                userId,
                status: 'completed',
                outputImageUrl: { not: null },
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
            skip: offset,
        })

        return generations.map(this.mapToGeneration)
    }

    async update(id: string, input: UpdateGenerationInput): Promise<Generation> {
        const generation = await prisma.image_generation.update({
            where: { id },
            data: {
                ...input,
                updatedAt: new Date(),
            },
        })

        return this.mapToGeneration(generation)
    }

    async delete(id: string): Promise<void> {
        await prisma.image_generation.delete({
            where: { id },
        })
    }

    private mapToGeneration(data: any): Generation {
        return {
            id: data.id,
            userId: data.userId,
            style: data.style,
            status: data.status,
            inputImageUrl: data.inputImageUrl,
            outputImageUrl: data.outputImageUrl,
            costCredits: data.costCredits,
            errorMessage: data.errorMessage,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
        }
    }
}
