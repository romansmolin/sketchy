import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyHistoryCommand, redoHistory, undoHistory } from './canvas-history'
import { CanvasSaveQueue } from './canvas-save-queue'
import { CanvasSessionStore } from './canvas-session-store'
import type { CanvasDocument } from './types'

const doc = (width: number): CanvasDocument => ({
    version: 1,
    width,
    height: 1000,
    background: { type: 'solid', color: '#ffffff' },
    elements: [],
})

describe('CanvasSaveQueue', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('debounces and saves only the latest document of a canvas', async () => {
        const save = vi.fn(async () => {})
        const queue = new CanvasSaveQueue({ save, delayMs: 800 })
        queue.schedule('a', doc(1))
        queue.schedule('a', doc(2))
        await vi.advanceTimersByTimeAsync(799)
        expect(save).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1)
        expect(save).toHaveBeenCalledTimes(1)
        expect(save).toHaveBeenCalledWith('a', doc(2))
    })

    it('a switch mid-debounce still saves the old canvas to the old canvas id', async () => {
        const save = vi.fn(async () => {})
        const queue = new CanvasSaveQueue({ save, delayMs: 800 })
        queue.schedule('a', doc(1))
        // User switches to canvas b: the page flushes a, then edits b.
        await queue.flush('a')
        queue.schedule('b', doc(2))
        await vi.advanceTimersByTimeAsync(800)
        expect(save.mock.calls).toEqual([
            ['a', doc(1)],
            ['b', doc(2)],
        ])
    })

    it('runs one save at a time', async () => {
        let inFlight = 0
        let maxInFlight = 0
        const save = vi.fn(async () => {
            inFlight += 1
            maxInFlight = Math.max(maxInFlight, inFlight)
            await new Promise((resolve) => setTimeout(resolve, 100))
            inFlight -= 1
        })
        const queue = new CanvasSaveQueue({ save, delayMs: 10 })
        queue.schedule('a', doc(1))
        queue.schedule('b', doc(2))
        queue.schedule('c', doc(3))
        await vi.advanceTimersByTimeAsync(1000)
        expect(save).toHaveBeenCalledTimes(3)
        expect(maxInFlight).toBe(1)
    })

    it('discard drops unsaved changes of a deleted canvas and reports errors', async () => {
        const events: string[] = []
        const save = vi.fn(async (canvasId: string) => {
            if (canvasId === 'b') throw new Error('offline')
        })
        const queue = new CanvasSaveQueue({ save, delayMs: 10, onEvent: (id, event) => events.push(`${id}:${event}`) })
        vi.spyOn(console, 'error').mockImplementation(() => {})
        queue.schedule('a', doc(1))
        queue.discard('a')
        queue.schedule('b', doc(2))
        await vi.advanceTimersByTimeAsync(10)
        expect(save).toHaveBeenCalledTimes(1)
        expect(events).toEqual(['b:saving', 'b:error'])
        expect(queue.hasPending()).toBe(false)
    })
})

describe('CanvasSessionStore', () => {
    it('keeps undo/redo scoped to each canvas across switches', () => {
        const store = new CanvasSessionStore()
        // Edit canvas a.
        let live = store.resume('a', doc(100))
        live = applyHistoryCommand(live, { type: 'RESIZE_ARTBOARD', width: 200, height: 1000 }, 1)
        // Switch to b: a's history is stashed; b starts fresh.
        store.stash('a', live)
        live = store.resume('b', doc(500))
        expect(live.past).toHaveLength(0)
        expect(undoHistory(live).present).toBe(live.present)

        // Back to a: undo still works there.
        store.stash('b', live)
        live = store.resume('a', null)
        expect(live.present?.width).toBe(200)
        const undone = undoHistory(live)
        expect(undone.present?.width).toBe(100)
        expect(redoHistory(undone).present?.width).toBe(200)

        store.forget('a')
        expect(store.resume('a', doc(300)).present?.width).toBe(300)
    })
})
