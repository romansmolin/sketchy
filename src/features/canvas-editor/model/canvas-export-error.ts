import type { CanvasExportErrorReason } from './contracts'

const MESSAGES: Record<CanvasExportErrorReason, string> = {
    tainted: 'The canvas contains an image that cannot be exported (cross-origin).',
    'too-large': 'The export is too large.',
    failed: 'The canvas could not be exported.',
}

export class CanvasExportError extends Error {
    readonly reason: CanvasExportErrorReason

    constructor(reason: CanvasExportErrorReason, options?: { cause?: unknown }) {
        super(MESSAGES[reason], options)
        this.name = 'CanvasExportError'
        this.reason = reason
    }
}

/** Maps anything thrown while rendering / encoding to a `CanvasExportError`. */
export function toCanvasExportError(error: unknown): CanvasExportError {
    if (error instanceof CanvasExportError) return error
    const name = error instanceof Error || (typeof DOMException !== 'undefined' && error instanceof DOMException) ? error.name : ''
    return new CanvasExportError(name === 'SecurityError' ? 'tainted' : 'failed', { cause: error })
}
