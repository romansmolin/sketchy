import { describe, expect, it } from 'vitest'
import {
    applyHistoryCommand,
    applyHistoryDocument,
    applyUntracked,
    CANVAS_HISTORY_COALESCE_MS,
    CANVAS_HISTORY_LIMIT,
    createCanvasHistory,
    redoHistory,
    undoHistory,
} from './canvas-history'
import type { CanvasDocument } from './types'

const baseDocument: CanvasDocument = {
    version: 1,
    width: 1000,
    height: 1000,
    background: { type: 'solid', color: '#ffffff' },
    elements: [
        {
            id: 't1',
            type: 'text',
            x: 10,
            y: 10,
            width: 400,
            height: 60,
            rotation: 0,
            opacity: 1,
            text: 'Hello',
            fontFamily: 'sans',
            fontSize: 48,
            fontWeight: 700,
            align: 'left',
            fill: '#111111',
            lineHeight: 1.2,
        },
    ],
}

const move = (x: number) => ({ type: 'UPDATE_ELEMENT' as const, id: 't1', patch: { x } })

describe('canvas history', () => {
    it('records one step per command and undoes it', () => {
        const state = applyHistoryCommand(createCanvasHistory(baseDocument), move(50), 0)
        expect(state.past).toEqual([baseDocument])
        expect(state.present?.elements[0].x).toBe(50)

        const undone = undoHistory(state)
        expect(undone.present).toBe(baseDocument)
        expect(undone.future).toHaveLength(1)
        expect(redoHistory(undone).present).toBe(state.present)
    })

    it('records nothing for a no-op command', () => {
        const initial = createCanvasHistory(baseDocument)
        expect(applyHistoryCommand(initial, move(10), 0)).toBe(initial)
    })

    it('coalesces rapid updates of the same element and keys', () => {
        let state = createCanvasHistory(baseDocument)
        state = applyHistoryCommand(state, move(20), 0)
        state = applyHistoryCommand(state, move(30), 200)
        state = applyHistoryCommand(state, move(40), 400)
        expect(state.past).toHaveLength(1)
        expect(undoHistory(state).present).toBe(baseDocument)
    })

    it('starts a new step after the coalesce window or for different keys', () => {
        let state = createCanvasHistory(baseDocument)
        state = applyHistoryCommand(state, move(20), 0)
        state = applyHistoryCommand(state, move(30), CANVAS_HISTORY_COALESCE_MS + 1)
        expect(state.past).toHaveLength(2)

        state = applyHistoryCommand(state, { type: 'UPDATE_ELEMENT', id: 't1', patch: { y: 99 } }, CANVAS_HISTORY_COALESCE_MS + 2)
        expect(state.past).toHaveLength(3)
    })

    it('applies a whole document as exactly one step', () => {
        const replacement: CanvasDocument = { ...baseDocument, elements: [] }
        const state = applyHistoryDocument(applyHistoryCommand(createCanvasHistory(baseDocument), move(20), 0), replacement)
        expect(state.present).toBe(replacement)
        expect(state.past).toHaveLength(2)
        expect(undoHistory(state).present?.elements[0].x).toBe(20)
    })

    it('does not record untracked changes', () => {
        const state = applyUntracked(createCanvasHistory(baseDocument), {
            type: 'UPDATE_ELEMENT',
            id: 't1',
            patch: { height: 72 },
        })
        expect(state.past).toHaveLength(0)
        expect(state.present?.elements[0].height).toBe(72)
    })

    it('clears redo when a new change is made', () => {
        const state = undoHistory(applyHistoryCommand(createCanvasHistory(baseDocument), move(20), 0))
        expect(state.future).toHaveLength(1)
        expect(applyHistoryCommand(state, move(70), 5000).future).toHaveLength(0)
    })

    it('keeps at most the history limit', () => {
        let state = createCanvasHistory(baseDocument)
        for (let i = 0; i < CANVAS_HISTORY_LIMIT + 10; i++) {
            state = applyHistoryCommand(state, move(100 + i), i * (CANVAS_HISTORY_COALESCE_MS + 1))
        }
        expect(state.past).toHaveLength(CANVAS_HISTORY_LIMIT)
    })

    it('is inert without a document', () => {
        const empty = createCanvasHistory(null)
        expect(applyHistoryCommand(empty, move(20), 0)).toBe(empty)
        expect(undoHistory(empty)).toBe(empty)
    })
})
