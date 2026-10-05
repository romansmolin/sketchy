import type { CanvasDocument } from './types'

export type CanvasSaveEvent = 'saving' | 'saved' | 'error'

export interface CanvasSaveQueueOptions {
    save(canvasId: string, document: CanvasDocument): Promise<void>
    /** Debounce after the last change of a canvas. */
    delayMs: number
    onEvent?(canvasId: string, event: CanvasSaveEvent): void
    setTimer?(callback: () => void, delayMs: number): unknown
    clearTimer?(handle: unknown): void
}

/**
 * Debounced autosave for several canvases. Each document is saved to the canvas it was scheduled
 * for, whatever canvas is active later; only the latest document per canvas is kept, and one save
 * runs at a time. Framework-free so it can be tested without React.
 */
export class CanvasSaveQueue {
    private pending = new Map<string, CanvasDocument>()
    private timers = new Map<string, unknown>()
    /** Canvases whose debounce elapsed (or were flushed), in order. */
    private ready: string[] = []
    private running: Promise<void> | null = null
    private readonly setTimer: (callback: () => void, delayMs: number) => unknown
    private readonly clearTimer: (handle: unknown) => void

    constructor(private readonly options: CanvasSaveQueueOptions) {
        this.setTimer = options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs))
        this.clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
    }

    schedule(canvasId: string, document: CanvasDocument): void {
        this.pending.set(canvasId, document)
        this.cancelTimer(canvasId)
        this.timers.set(
            canvasId,
            this.setTimer(() => {
                this.timers.delete(canvasId)
                this.markReady(canvasId)
            }, this.options.delayMs)
        )
    }

    /** Saves now: one canvas, or every pending one. Resolves when the queue is idle. */
    flush(canvasId?: string): Promise<void> {
        const ids = canvasId === undefined ? [...this.pending.keys()] : [canvasId]
        for (const id of ids) {
            if (!this.pending.has(id)) continue
            this.cancelTimer(id)
            this.markReady(id)
        }
        return this.running ?? Promise.resolve()
    }

    /** Drops unsaved changes of a canvas (e.g. it was deleted). */
    discard(canvasId: string): void {
        this.cancelTimer(canvasId)
        this.pending.delete(canvasId)
        this.ready = this.ready.filter((id) => id !== canvasId)
    }

    hasPending(canvasId?: string): boolean {
        return canvasId === undefined ? this.pending.size > 0 : this.pending.has(canvasId)
    }

    private cancelTimer(canvasId: string) {
        const timer = this.timers.get(canvasId)
        if (timer === undefined) return
        this.clearTimer(timer)
        this.timers.delete(canvasId)
    }

    private markReady(canvasId: string) {
        if (!this.ready.includes(canvasId)) this.ready.push(canvasId)
        this.running ??= this.drain().finally(() => {
            this.running = null
        })
    }

    private async drain(): Promise<void> {
        while (this.ready.length > 0) {
            const canvasId = this.ready.shift()!
            const document = this.pending.get(canvasId)
            if (!document) continue
            this.pending.delete(canvasId)
            this.options.onEvent?.(canvasId, 'saving')
            try {
                await this.options.save(canvasId, document)
                // A newer document may have been scheduled meanwhile; it saves on its own timer.
                this.options.onEvent?.(canvasId, 'saved')
            } catch (error) {
                console.error('Canvas save failed:', error)
                this.options.onEvent?.(canvasId, 'error')
            }
        }
    }
}
