import { createCanvasHistory, type CanvasHistoryState } from './canvas-history'
import type { CanvasDocument } from './types'

/**
 * Undo/redo per canvas. The editor has one live history (the active canvas); switching stashes it
 * here and restores the target's, so undo never crosses canvases and survives switching back.
 */
export class CanvasSessionStore {
    private histories = new Map<string, CanvasHistoryState>()

    /** Remembers the history of the canvas being left. */
    stash(canvasId: string, history: CanvasHistoryState): void {
        this.histories.set(canvasId, history)
    }

    /** History to resume for a canvas: the stashed one, or a fresh one for `document`. */
    resume(canvasId: string, document: CanvasDocument | null): CanvasHistoryState {
        return this.histories.get(canvasId) ?? createCanvasHistory(document)
    }

    forget(canvasId: string): void {
        this.histories.delete(canvasId)
    }

    clear(): void {
        this.histories.clear()
    }
}
