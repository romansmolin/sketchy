'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { findCanvasElement } from './canvas-operations'
import {
    applyHistoryCommand,
    applyHistoryDocument,
    applyUntracked,
    createCanvasHistory,
    redoHistory,
    undoHistory,
    type CanvasHistoryState,
} from './canvas-history'
import type {
    CanvasDocument,
    CanvasDocumentActions,
    CanvasDocumentCommand,
    CanvasHistoryControls,
} from './types'

export interface UseCanvasDocumentResult {
    document: CanvasDocument | null
    /** Loads a document and resets undo history. */
    replaceDocument: (doc: CanvasDocument | null) => void
    /** Current document + undo history (to park it while another canvas is edited). */
    exportHistory: () => CanvasHistoryState
    /** Resumes a parked document + undo history. */
    restoreHistory: (state: CanvasHistoryState) => void
    actions: CanvasDocumentActions
    history: CanvasHistoryControls
}

const createId = () => crypto.randomUUID()

/**
 * Local in-memory canvas state with undo/redo. `initial` seeds the state only; use `replaceDocument` for loads.
 * Every action goes through `applyCanvasCommand`; all actions are no-ops while `document` is null.
 */
export function useCanvasDocument(initial: CanvasDocument | null = null): UseCanvasDocumentResult {
    const [state, setState] = useState<CanvasHistoryState>(() => createCanvasHistory(initial))
    // Latest state for synchronous reads in actions (e.g. duplicate's return value). Advanced
    // eagerly on dispatch so back-to-back actions in one tick see each other, then reconciled
    // with committed state.
    const latestRef = useRef<CanvasHistoryState>(state)

    useEffect(() => {
        latestRef.current = state
    }, [state])

    const update = useCallback((transition: (current: CanvasHistoryState) => CanvasHistoryState) => {
        latestRef.current = transition(latestRef.current)
        setState(transition)
    }, [])

    const replaceDocument = useCallback(
        (doc: CanvasDocument | null) => {
            update(() => createCanvasHistory(doc))
        },
        [update]
    )

    const exportHistory = useCallback(() => latestRef.current, [])
    const restoreHistory = useCallback((next: CanvasHistoryState) => update(() => next), [update])

    const applyCommand = useCallback(
        (command: CanvasDocumentCommand) => {
            // One timestamp per dispatch so the eager and committed transitions agree.
            const now = Date.now()
            update((current) => applyHistoryCommand(current, command, now))
        },
        [update]
    )

    const actions = useMemo<CanvasDocumentActions>(
        () => ({
            addText(input = {}) {
                const id = input.id ?? createId()
                applyCommand({ type: 'ADD_TEXT', input: { ...input, id } })
                return id
            },
            addImage(input) {
                const id = input.id ?? createId()
                applyCommand({ type: 'ADD_IMAGE', input: { ...input, id } })
                return id
            },
            updateElement(id, patch) {
                applyCommand({ type: 'UPDATE_ELEMENT', id, patch })
            },
            removeElement(id) {
                applyCommand({ type: 'DELETE_ELEMENT', id })
            },
            duplicateElement(id) {
                const current = latestRef.current.present
                if (!current || !findCanvasElement(current, id)) return null
                const newId = createId()
                applyCommand({ type: 'DUPLICATE_ELEMENT', id, newId })
                const next = latestRef.current.present
                return next && findCanvasElement(next, newId) ? newId : null
            },
            reorderElement(id, direction) {
                applyCommand({ type: 'REORDER_ELEMENT', id, direction })
            },
            setBackground(background) {
                applyCommand({ type: 'SET_BACKGROUND', background })
            },
            resizeArtboard({ width, height }) {
                applyCommand({ type: 'RESIZE_ARTBOARD', width, height })
            },
            applyCommand,
            applyDocument(document) {
                update((current) => applyHistoryDocument(current, document))
            },
            syncTextHeight(id, height) {
                update((current) => applyUntracked(current, { type: 'UPDATE_ELEMENT', id, patch: { height } }))
            },
        }),
        [applyCommand, update]
    )

    const undo = useCallback(() => update(undoHistory), [update])
    const redo = useCallback(() => update(redoHistory), [update])

    const canUndo = state.present !== null && state.past.length > 0
    const canRedo = state.present !== null && state.future.length > 0
    const history = useMemo<CanvasHistoryControls>(
        () => ({ canUndo, canRedo, undo, redo }),
        [canUndo, canRedo, undo, redo]
    )

    return { document: state.present, replaceDocument, exportHistory, restoreHistory, actions, history }
}
