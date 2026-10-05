import type { CanvasDocument } from '../../../model/types'
import type {
    CreateCanvasInput,
    ICanvasRepository,
    StoredCanvas,
} from '../interfaces/canvas-repository.interface'

/** Test double with the same ordering rules as the Prisma repository. */
export class InMemoryCanvasRepository implements ICanvasRepository {
    canvases: StoredCanvas[] = []
    private sequence = 0

    seed(projectId: string, document: unknown, name = 'Main'): StoredCanvas {
        const canvas: StoredCanvas = {
            id: `canvas-${++this.sequence}`,
            projectId,
            name,
            position: this.nextPosition(projectId),
            document,
            updatedAt: new Date(0),
        }
        this.canvases.push(canvas)
        return canvas
    }

    async listByProjectId(projectId: string) {
        return this.canvases
            .filter((canvas) => canvas.projectId === projectId)
            .sort((a, b) => a.position - b.position)
    }

    async findById(projectId: string, canvasId: string) {
        return this.canvases.find((canvas) => canvas.projectId === projectId && canvas.id === canvasId) ?? null
    }

    async findPrimary(projectId: string) {
        return (await this.listByProjectId(projectId))[0] ?? null
    }

    async countByProjectId(projectId: string) {
        return (await this.listByProjectId(projectId)).length
    }

    async createMany(projectId: string, inputs: CreateCanvasInput[]) {
        return inputs.map((input) => this.seed(projectId, input.document, input.name))
    }

    async update(projectId: string, canvasId: string, input: { document: CanvasDocument; name?: string }) {
        const canvas = await this.findById(projectId, canvasId)
        if (!canvas) return null
        Object.assign(canvas, { document: input.document, ...(input.name ? { name: input.name } : {}) })
        return canvas
    }

    async delete(projectId: string, canvasId: string) {
        const before = this.canvases.length
        this.canvases = this.canvases.filter((canvas) => !(canvas.projectId === projectId && canvas.id === canvasId))
        return this.canvases.length < before
    }

    async upsertPrimary(projectId: string, document: CanvasDocument) {
        const primary = await this.findPrimary(projectId)
        if (primary) {
            primary.document = document
            return primary
        }
        return this.seed(projectId, document)
    }

    private nextPosition(projectId: string) {
        const positions = this.canvases.filter((canvas) => canvas.projectId === projectId).map((canvas) => canvas.position)
        return positions.length === 0 ? 0 : Math.max(...positions) + 1
    }
}
