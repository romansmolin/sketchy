import type { CanvasDocument } from '@/entities/canvas'

export interface CreativeSeriesRequest {
    /** Idempotency key: new per paid attempt, reused only to retry that attempt. */
    requestId: string
    sourceVersionId: string
    presetIds: string[]
    templateId: string | null
    /** Sent as `texts.headline` when a template is chosen. */
    headline: string
}

export interface CreativeSeriesCanvas {
    id: string
    name: string
    document: CanvasDocument | null
}

/** On failure `message` is null when the page already informed the user (buy-credits modal). */
export type CreativeSeriesOutcome =
    | { ok: true; canvases: CreativeSeriesCanvas[] }
    | { ok: false; retryable: boolean; message: string | null }
