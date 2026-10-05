import { applyCanvasCommand } from './apply-canvas-command'
import type { CanvasDocument, CanvasDocumentCommand } from './types'

/**
 * Snapshot undo/redo for the canvas document. Documents are immutable, so a
 * step is just the previous document reference. Pure: the hook owns time.
 */
export interface CanvasHistoryState {
    present: CanvasDocument | null
    past: CanvasDocument[]
    future: CanvasDocument[]
    /** Key of the last coalescable update (element id + patch keys), or null. */
    lastCoalesceKey: string | null
    /** Timestamp (ms) of the last recorded change, for coalescing. */
    lastAt: number
}

export const CANVAS_HISTORY_LIMIT = 50
/** Rapid updates of the same element and fields (typing, nudging) within this window are one step. */
export const CANVAS_HISTORY_COALESCE_MS = 1000

export function createCanvasHistory(document: CanvasDocument | null): CanvasHistoryState {
    return { present: document, past: [], future: [], lastCoalesceKey: null, lastAt: 0 }
}

function coalesceKey(command: CanvasDocumentCommand): string | null {
    if (command.type !== 'UPDATE_ELEMENT') return null
    return `${command.id}:${Object.keys(command.patch).sort().join(',')}`
}

function pushPast(past: CanvasDocument[], document: CanvasDocument): CanvasDocument[] {
    const next = [...past, document]
    return next.length > CANVAS_HISTORY_LIMIT ? next.slice(next.length - CANVAS_HISTORY_LIMIT) : next
}

/** Applies a command as an undoable step (coalescing rapid updates). No-ops record nothing. */
export function applyHistoryCommand(
    state: CanvasHistoryState,
    command: CanvasDocumentCommand,
    now: number
): CanvasHistoryState {
    const { present } = state
    if (!present) return state
    const next = applyCanvasCommand(present, command)
    if (next === present) return state

    const key = coalesceKey(command)
    const coalesce =
        key !== null &&
        key === state.lastCoalesceKey &&
        now - state.lastAt <= CANVAS_HISTORY_COALESCE_MS &&
        state.past.length > 0

    return {
        present: next,
        past: coalesce ? state.past : pushPast(state.past, present),
        future: [],
        lastCoalesceKey: key,
        lastAt: now,
    }
}

/** Replaces the whole document as exactly one undoable step (e.g. applying an AI redesign). */
export function applyHistoryDocument(state: CanvasHistoryState, document: CanvasDocument): CanvasHistoryState {
    const { present } = state
    if (!present || document === present) return state
    return { present: document, past: pushPast(state.past, present), future: [], lastCoalesceKey: null, lastAt: 0 }
}

/**
 * Applies a derived change without recording it (e.g. measured text height).
 * Pending redo steps are kept: the change is a render fact, not a user edit.
 */
export function applyUntracked(state: CanvasHistoryState, command: CanvasDocumentCommand): CanvasHistoryState {
    const { present } = state
    if (!present) return state
    const next = applyCanvasCommand(present, command)
    return next === present ? state : { ...state, present: next }
}

export function undoHistory(state: CanvasHistoryState): CanvasHistoryState {
    const { present, past } = state
    if (!present || past.length === 0) return state
    return {
        present: past[past.length - 1],
        past: past.slice(0, -1),
        future: [present, ...state.future],
        lastCoalesceKey: null,
        lastAt: 0,
    }
}

export function redoHistory(state: CanvasHistoryState): CanvasHistoryState {
    const { present, future } = state
    if (!present || future.length === 0) return state
    return {
        present: future[0],
        past: pushPast(state.past, present),
        future: future.slice(1),
        lastCoalesceKey: null,
        lastAt: 0,
    }
}
