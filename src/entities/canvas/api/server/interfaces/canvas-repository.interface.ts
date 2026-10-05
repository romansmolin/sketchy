import type { CanvasDocument } from '../../../model/types'

export interface StoredCanvas {
    id: string
    projectId: string
    name: string
    position: number
    /** Raw stored JSON; callers must validate it (it may predate the current schema). */
    document: unknown
    updatedAt: Date
}

export interface CreateCanvasInput {
    name: string
    document: CanvasDocument
}

/** Project canvases. The primary canvas is the first by (position, createdAt). */
export interface ICanvasRepository {
    /** Primary first, then by position. */
    listByProjectId(projectId: string): Promise<StoredCanvas[]>
    findById(projectId: string, canvasId: string): Promise<StoredCanvas | null>
    findPrimary(projectId: string): Promise<StoredCanvas | null>
    countByProjectId(projectId: string): Promise<number>
    /** Appends canvases after the project's last position, in one transaction. */
    createMany(projectId: string, inputs: CreateCanvasInput[]): Promise<StoredCanvas[]>
    /** Returns null when the canvas does not exist in this project. */
    update(projectId: string, canvasId: string, input: { document: CanvasDocument; name?: string }): Promise<StoredCanvas | null>
    /** Returns false when the canvas does not exist in this project. */
    delete(projectId: string, canvasId: string): Promise<boolean>
    /** Writes the primary canvas, creating it when the project has none (legacy single-canvas API). */
    upsertPrimary(projectId: string, document: CanvasDocument): Promise<StoredCanvas>
}
