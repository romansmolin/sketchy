'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { CanvasDocument, CanvasRedesignVariant } from '@/entities/canvas'
import type { CanvasRendererApi, CanvasWorkspaceServices } from './contracts'

/** Longest side (px) of the canvas render sent to the AI; enough for layout analysis. */
export const REDESIGN_PREVIEW_MAX_SIDE = 1024

export type CanvasRedesignPhase = 'form' | 'generating' | 'results'

export interface CanvasRedesignState {
    open: boolean
    phase: CanvasRedesignPhase
    instruction: string
    /** Error shown on the form, or null. */
    error: string | null
    /** The last attempt's outcome is unknown; "Try again" resends the same request id. */
    retryable: boolean
    variants: CanvasRedesignVariant[]
    selectedId: string | null
    /** Document the variants were generated from. */
    sourceDocument: CanvasDocument | null
}

const INITIAL_STATE: CanvasRedesignState = {
    open: false,
    phase: 'form',
    instruction: '',
    error: null,
    retryable: false,
    variants: [],
    selectedId: null,
    sourceDocument: null,
}

export interface UseCanvasRedesignOptions {
    document: CanvasDocument
    renderer: CanvasRendererApi | null
    generateRedesign: CanvasWorkspaceServices['generateRedesign']
    /** Applies the chosen document (one undo step) and resets selection. */
    onApply: (document: CanvasDocument) => void
    /** Called when variants arrive while the panel is closed; `open` reopens it. */
    onReadyInBackground?: (open: () => void) => void
}

function serialize(document: CanvasDocument | null): string | null {
    return document ? JSON.stringify(document) : null
}

/**
 * Redesign flow state. Lives in the workspace (not the panel) so closing the
 * panel keeps an in-flight request and its results. Variants never touch the
 * working document until `apply`.
 */
export function useCanvasRedesign({
    document,
    renderer,
    generateRedesign,
    onApply,
    onReadyInBackground,
}: UseCanvasRedesignOptions) {
    const [state, setState] = useState<CanvasRedesignState>(INITIAL_STATE)
    /** Request id of the attempt in flight or last failed with an unknown outcome. */
    const requestIdRef = useRef<string | null>(null)
    const openRef = useRef(false)
    const mountedRef = useRef(true)

    useEffect(() => {
        openRef.current = state.open
    }, [state.open])

    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
        }
    }, [])

    const run = useCallback(
        async (requestId: string) => {
            if (!renderer) {
                setState((current) => ({ ...current, error: 'The canvas is still loading. Try again in a moment.' }))
                return
            }
            const source = document
            requestIdRef.current = requestId
            setState((current) => ({ ...current, phase: 'generating', error: null, retryable: false }))

            let preview: Blob
            try {
                const pixelRatio = Math.min(1, REDESIGN_PREVIEW_MAX_SIDE / Math.max(source.width, source.height))
                preview = await renderer.exportPng({ pixelRatio })
            } catch (error) {
                console.error('Redesign preview render failed:', error)
                if (!mountedRef.current) return
                requestIdRef.current = null
                setState((current) => ({
                    ...current,
                    phase: current.variants.length > 0 ? 'results' : 'form',
                    error: "Couldn't prepare a preview of your design. You weren't charged.",
                }))
                return
            }

            const outcome = await generateRedesign({
                document: source,
                preview,
                instruction: state.instruction.trim(),
                requestId,
            })
            if (!mountedRef.current || requestIdRef.current !== requestId) return

            if (outcome.ok) {
                requestIdRef.current = null
                setState((current) => ({
                    ...current,
                    phase: 'results',
                    variants: outcome.variants,
                    selectedId: outcome.variants[0]?.id ?? null,
                    sourceDocument: source,
                    error: null,
                }))
                if (!openRef.current) {
                    onReadyInBackground?.(() => setState((current) => ({ ...current, open: true })))
                }
                return
            }

            if (!outcome.retryable) requestIdRef.current = null
            setState((current) => ({
                ...current,
                phase: current.variants.length > 0 ? 'results' : 'form',
                error: outcome.message,
                retryable: outcome.retryable,
            }))
        },
        [document, renderer, generateRedesign, state.instruction, onReadyInBackground]
    )

    /** New paid attempt (Generate / Regenerate). */
    const generate = useCallback(() => {
        if (state.phase === 'generating') return
        void run(crypto.randomUUID())
    }, [run, state.phase])

    /** Resends the last attempt with the same request id; the server never charges twice for it. */
    const retry = useCallback(() => {
        const requestId = requestIdRef.current
        if (state.phase === 'generating' || !requestId) return
        void run(requestId)
    }, [run, state.phase])

    const selectedVariant = state.variants.find((variant) => variant.id === state.selectedId) ?? null
    /** The working canvas changed since the variants were generated. */
    const documentChanged =
        state.open &&
        state.phase === 'results' &&
        state.sourceDocument !== null &&
        serialize(state.sourceDocument) !== serialize(document)

    const apply = useCallback(() => {
        if (!selectedVariant) return
        onApply(selectedVariant.document)
        requestIdRef.current = null
        setState((current) => ({ ...INITIAL_STATE, instruction: current.instruction }))
    }, [selectedVariant, onApply])

    return {
        state,
        selectedVariant,
        documentChanged,
        setOpen: (open: boolean) => setState((current) => ({ ...current, open })),
        setInstruction: (instruction: string) => setState((current) => ({ ...current, instruction })),
        select: (selectedId: string) => setState((current) => ({ ...current, selectedId })),
        generate,
        retry,
        apply,
    }
}

export type UseCanvasRedesignResult = ReturnType<typeof useCanvasRedesign>
