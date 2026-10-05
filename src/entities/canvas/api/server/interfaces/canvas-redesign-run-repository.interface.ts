import type { CanvasRedesignVariant } from '../../../model/redesign/types'

export type CanvasRedesignRunStatus = 'processing' | 'completed' | 'failed'

export interface CanvasRedesignRun {
    id: string
    userId: string
    projectId: string
    requestId: string
    status: CanvasRedesignRunStatus
    costCredits: number
    /** Set when completed. */
    variants: CanvasRedesignVariant[] | null
    errorMessage: string | null
}

export interface CreateCanvasRedesignRunInput {
    userId: string
    projectId: string
    requestId: string
    instruction: string | null
    costCredits: number
}

export interface ICanvasRedesignRunRepository {
    findByRequestId(userId: string, requestId: string): Promise<CanvasRedesignRun | null>
    /** Inserts a `processing` run; when (userId, requestId) already exists returns that run with `created: false`. */
    createProcessing(input: CreateCanvasRedesignRunInput): Promise<{ created: boolean; run: CanvasRedesignRun }>
    markCompleted(id: string, variants: CanvasRedesignVariant[]): Promise<void>
    markFailed(id: string, errorMessage: string): Promise<void>
}
