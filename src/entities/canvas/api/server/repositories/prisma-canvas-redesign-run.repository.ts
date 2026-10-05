import { injectable } from 'inversify'
import { Prisma, type canvas_redesign_run } from '@prisma/client'
import { prisma } from '@/shared/lib/database/prisma'
import type {
    CanvasRedesignRun,
    CreateCanvasRedesignRunInput,
    ICanvasRedesignRunRepository,
} from '../interfaces/canvas-redesign-run-repository.interface'
import type { CanvasRedesignVariant } from '../../../model/redesign/types'

const isUniqueViolation = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

@injectable()
export class PrismaCanvasRedesignRunRepository implements ICanvasRedesignRunRepository {
    async findByRequestId(userId: string, requestId: string): Promise<CanvasRedesignRun | null> {
        const row = await prisma.canvas_redesign_run.findUnique({
            where: { userId_requestId: { userId, requestId } },
        })
        return row ? this.map(row) : null
    }

    async createProcessing(input: CreateCanvasRedesignRunInput): Promise<{ created: boolean; run: CanvasRedesignRun }> {
        try {
            const row = await prisma.canvas_redesign_run.create({
                data: {
                    userId: input.userId,
                    projectId: input.projectId,
                    requestId: input.requestId,
                    instruction: input.instruction,
                    costCredits: input.costCredits,
                    status: 'processing',
                },
            })
            return { created: true, run: this.map(row) }
        } catch (error) {
            if (!isUniqueViolation(error)) throw error
            const existing = await this.findByRequestId(input.userId, input.requestId)
            if (!existing) throw error
            return { created: false, run: existing }
        }
    }

    async markCompleted(id: string, variants: CanvasRedesignVariant[]): Promise<void> {
        await prisma.canvas_redesign_run.update({
            where: { id },
            // Variants are validated CanvasDocuments (plain JSON).
            data: { status: 'completed', variants: variants as unknown as Prisma.InputJsonValue },
        })
    }

    async markFailed(id: string, errorMessage: string): Promise<void> {
        await prisma.canvas_redesign_run.update({
            where: { id },
            data: { status: 'failed', errorMessage },
        })
    }

    private map(row: canvas_redesign_run): CanvasRedesignRun {
        return {
            id: row.id,
            userId: row.userId,
            projectId: row.projectId,
            requestId: row.requestId,
            status: row.status,
            costCredits: row.costCredits,
            variants: (row.variants as unknown as CanvasRedesignVariant[] | null) ?? null,
            errorMessage: row.errorMessage,
        }
    }
}
