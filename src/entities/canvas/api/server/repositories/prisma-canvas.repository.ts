import { injectable } from 'inversify'
import type { edit_project_canvas, Prisma } from '@prisma/client'
import { prisma } from '@/shared/lib/database/prisma'
import type {
    CreateCanvasInput,
    ICanvasRepository,
    StoredCanvas,
} from '../interfaces/canvas-repository.interface'
import type { CanvasDocument } from '../../../model/types'

const PRIMARY_ORDER: Prisma.edit_project_canvasOrderByWithRelationInput[] = [
    { position: 'asc' },
    { createdAt: 'asc' },
]

// CanvasDocument is plain JSON (validated by canvasDocumentSchema before reaching here).
const toJson = (document: CanvasDocument) => document as unknown as Prisma.InputJsonValue

@injectable()
export class PrismaCanvasRepository implements ICanvasRepository {
    async listByProjectId(projectId: string): Promise<StoredCanvas[]> {
        const rows = await prisma.edit_project_canvas.findMany({ where: { projectId }, orderBy: PRIMARY_ORDER })
        return rows.map(this.map)
    }

    async findById(projectId: string, canvasId: string): Promise<StoredCanvas | null> {
        const row = await prisma.edit_project_canvas.findFirst({ where: { id: canvasId, projectId } })
        return row ? this.map(row) : null
    }

    async findPrimary(projectId: string): Promise<StoredCanvas | null> {
        const row = await prisma.edit_project_canvas.findFirst({ where: { projectId }, orderBy: PRIMARY_ORDER })
        return row ? this.map(row) : null
    }

    async countByProjectId(projectId: string): Promise<number> {
        return prisma.edit_project_canvas.count({ where: { projectId } })
    }

    async createMany(projectId: string, inputs: CreateCanvasInput[]): Promise<StoredCanvas[]> {
        if (inputs.length === 0) return []
        const rows = await prisma.$transaction(async (tx) => {
            const last = await tx.edit_project_canvas.aggregate({ where: { projectId }, _max: { position: true } })
            const start = last._max.position === null ? 0 : last._max.position + 1
            const created: edit_project_canvas[] = []
            for (const [index, input] of inputs.entries()) {
                created.push(
                    await tx.edit_project_canvas.create({
                        data: { projectId, name: input.name, position: start + index, document: toJson(input.document) },
                    })
                )
            }
            return created
        })
        return rows.map(this.map)
    }

    async update(
        projectId: string,
        canvasId: string,
        input: { document: CanvasDocument; name?: string }
    ): Promise<StoredCanvas | null> {
        const result = await prisma.edit_project_canvas.updateMany({
            where: { id: canvasId, projectId },
            data: { document: toJson(input.document), ...(input.name !== undefined ? { name: input.name } : {}) },
        })
        if (result.count === 0) return null
        return this.findById(projectId, canvasId)
    }

    async delete(projectId: string, canvasId: string): Promise<boolean> {
        const result = await prisma.edit_project_canvas.deleteMany({ where: { id: canvasId, projectId } })
        return result.count > 0
    }

    async upsertPrimary(projectId: string, document: CanvasDocument): Promise<StoredCanvas> {
        const primary = await this.findPrimary(projectId)
        if (primary) {
            const row = await prisma.edit_project_canvas.update({
                where: { id: primary.id },
                data: { document: toJson(document) },
            })
            return this.map(row)
        }
        const [created] = await this.createMany(projectId, [{ name: 'Main', document }])
        return created
    }

    private map(row: edit_project_canvas): StoredCanvas {
        return {
            id: row.id,
            projectId: row.projectId,
            name: row.name,
            position: row.position,
            document: row.document,
            updatedAt: row.updatedAt,
        }
    }
}
