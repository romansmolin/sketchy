'use client'

import { useEffect } from 'react'
import type { CanvasHistoryControls } from '@/entities/canvas'
import { isEditableTarget } from './use-canvas-keyboard'

/**
 * Cmd/Ctrl+Z undo, Shift+Cmd/Ctrl+Z or Ctrl+Y redo. Ignored inside form
 * controls so native text undo keeps working there.
 */
export function useCanvasHistoryKeyboard({ canUndo, canRedo, undo, redo }: CanvasHistoryControls) {
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.altKey) return
            if (!(event.metaKey || event.ctrlKey)) return
            if (isEditableTarget(event.target) || isEditableTarget(window.document.activeElement)) return

            const key = event.key.toLowerCase()
            const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey && !event.metaKey)
            const isUndo = key === 'z' && !event.shiftKey

            if (isUndo) {
                event.preventDefault()
                if (canUndo) undo()
            } else if (isRedo) {
                event.preventDefault()
                if (canRedo) redo()
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [canUndo, canRedo, undo, redo])
}
