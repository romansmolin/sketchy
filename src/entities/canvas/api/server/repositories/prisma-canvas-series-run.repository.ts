import { injectable } from 'inversify'
import { Prisma, type canvas_series_run } from '@prisma/client'
import { prisma } from '@/shared/lib/database/prisma'
import type {
    CanvasSeriesRun,
    CreateCanvasSeriesRunInput,
    ICanvasSeriesRunRepository,
} from '../interfaces/canvas-series-run-repository.interface'

const isUniqueViolation = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

const toStringArray = (value: Prisma.JsonValue | null): string[] | null =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null

@injectable()
export class PrismaCanvasSeriesRunRepository implements ICanvasSeriesRunRepository {
    async findByRequestId(userId: string, requestId: string): Promise<CanvasSeriesRun | null> {
        const row = await prisma.canvas_series_run.findUnique({
            where: { userId_requestId: { userId, requestId } },
        })
        return row ? this.map(row) : null
    }

    async createProcessing(input: CreateCanvasSeriesRunInput): Promise<{ created: boolean; run: CanvasSeriesRun }> {
        try {
            const row = await prisma.canvas_series_run.create({
                data: {
                    userId: input.userId,
                    projectId: input.projectId,
                    requestId: input.requestId,
                    presetIds: input.presetIds,
                    templateId: input.templateId,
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

    async markCompleted(id: string, canvasIds: string[]): Promise<void> {
        await prisma.canvas_series_run.update({ where: { id }, data: { status: 'completed', canvasIds } })
    }

    async markFailed(id: string, errorMessage: string): Promise<void> {
        await prisma.canvas_series_run.update({ where: { id }, data: { status: 'failed', errorMessage } })
    }

    private map(row: canvas_series_run): CanvasSeriesRun {
        return {
            id: row.id,
            userId: row.userId,
            projectId: row.projectId,
            requestId: row.requestId,
            status: row.status,
            presetIds: toStringArray(row.presetIds) ?? [],
            templateId: row.templateId,
            costCredits: row.costCredits,
            canvasIds: toStringArray(row.canvasIds),
            errorMessage: row.errorMessage,
        }
    }
}
