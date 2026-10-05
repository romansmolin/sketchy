export type CanvasSeriesRunStatus = 'processing' | 'completed' | 'failed'

export interface CanvasSeriesRun {
    id: string
    userId: string
    projectId: string
    requestId: string
    status: CanvasSeriesRunStatus
    presetIds: string[]
    templateId: string | null
    costCredits: number
    /** Canvases created by the run; set when completed. */
    canvasIds: string[] | null
    errorMessage: string | null
}

export interface CreateCanvasSeriesRunInput {
    userId: string
    projectId: string
    requestId: string
    presetIds: string[]
    templateId: string | null
    costCredits: number
}

export interface ICanvasSeriesRunRepository {
    findByRequestId(userId: string, requestId: string): Promise<CanvasSeriesRun | null>
    /** Inserts a `processing` run; when (userId, requestId) already exists returns that run with `created: false`. */
    createProcessing(input: CreateCanvasSeriesRunInput): Promise<{ created: boolean; run: CanvasSeriesRun }>
    markCompleted(id: string, canvasIds: string[]): Promise<void>
    markFailed(id: string, errorMessage: string): Promise<void>
}
