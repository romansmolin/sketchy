'use client'

import { useEffect } from 'react'
import type { CanvasElement, CanvasElementPatch } from '@/entities/canvas'

const NUDGE = 1
const NUDGE_LARGE = 10

const ARROW_DELTAS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
}

export function isEditableTarget(target: EventTarget | null): boolean {
    if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false
    return (
        target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
    )
}

export type CanvasKeyboardOptions = {
    /** The selected element as currently in the document, or `null`. */
    selectedElement: CanvasElement | null
    onSelect: (id: string | null) => void
    onChangeElement: (id: string, patch: CanvasElementPatch) => void
    onDeleteElement: (id: string) => void
}

/**
 * Window-level shortcuts for the viewport: Delete/Backspace, Escape, arrow
 * nudges (Shift = 10px). Ignored while the user types in a form control.
 */
export function useCanvasKeyboard({ selectedElement, onSelect, onChangeElement, onDeleteElement }: CanvasKeyboardOptions) {
    useEffect(() => {
        if (!selectedElement) return

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented) return
            if (isEditableTarget(event.target) || isEditableTarget(window.document.activeElement)) return
            if (event.metaKey || event.ctrlKey || event.altKey) return

            if (event.key === 'Escape') {
                onSelect(null)
                return
            }

            if (event.key === 'Delete' || event.key === 'Backspace') {
                event.preventDefault()
                if (!selectedElement.locked) onDeleteElement(selectedElement.id)
                return
            }

            const delta = ARROW_DELTAS[event.key]
            if (delta) {
                event.preventDefault()
                if (selectedElement.locked) return
                const step = event.shiftKey ? NUDGE_LARGE : NUDGE
                onChangeElement(selectedElement.id, {
                    x: selectedElement.x + delta[0] * step,
                    y: selectedElement.y + delta[1] * step,
                })
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [selectedElement, onSelect, onChangeElement, onDeleteElement])
}
