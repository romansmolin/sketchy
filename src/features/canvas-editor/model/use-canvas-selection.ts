'use client'

import { useState } from 'react'
import { findCanvasElement, type CanvasDocument, type CanvasElement } from '@/entities/canvas'

export interface UseCanvasSelectionResult {
    /** `null` when nothing is selected or the selected element no longer exists. */
    selectedId: string | null
    selectedElement: CanvasElement | null
    select: (id: string | null) => void
}

/**
 * UI-only selection state. The selection is derived against the current
 * document, so an element that disappears (delete, undo, remote reload)
 * is deselected without an effect.
 */
export function useCanvasSelection(document: CanvasDocument): UseCanvasSelectionResult {
    const [rawSelectedId, setRawSelectedId] = useState<string | null>(null)

    const selectedElement = rawSelectedId ? (findCanvasElement(document, rawSelectedId) ?? null) : null

    return {
        selectedId: selectedElement ? selectedElement.id : null,
        selectedElement,
        select: setRawSelectedId,
    }
}
