import { CANVAS_MAX_ELEMENTS } from './canvas-document.schema'
import { createImageElement, createTextElement } from './canvas-elements'
import {
    duplicateCanvasElement,
    findCanvasElement,
    removeCanvasElement,
    reorderCanvasElement,
    setCanvasBackground,
    updateCanvasElement,
} from './canvas-operations'
import { resizeCanvasDocument } from './resize-canvas-document'
import type { CanvasDocument, CanvasDocumentCommand, CanvasElement } from './types'

function appendElement(doc: CanvasDocument, element: CanvasElement): CanvasDocument {
    return { ...doc, elements: [...doc.elements, element] }
}

function canAdd(doc: CanvasDocument, id: string): boolean {
    return doc.elements.length < CANVAS_MAX_ELEMENTS && !findCanvasElement(doc, id)
}

/**
 * Pure reducer for semantic document commands. Returns `doc` (same reference) on no-ops,
 * including ADD_* / DUPLICATE_* with an id that already exists or when the element limit is reached.
 */
export function applyCanvasCommand(doc: CanvasDocument, command: CanvasDocumentCommand): CanvasDocument {
    switch (command.type) {
        case 'ADD_TEXT':
            return canAdd(doc, command.input.id) ? appendElement(doc, createTextElement(command.input, doc)) : doc
        case 'ADD_IMAGE': {
            const { naturalWidth, naturalHeight } = command.input
            const validSize =
                Number.isFinite(naturalWidth) && naturalWidth > 0 && Number.isFinite(naturalHeight) && naturalHeight > 0
            return validSize && canAdd(doc, command.input.id)
                ? appendElement(doc, createImageElement(command.input, doc))
                : doc
        }
        case 'UPDATE_ELEMENT':
            return updateCanvasElement(doc, command.id, command.patch)
        case 'DELETE_ELEMENT':
            return removeCanvasElement(doc, command.id)
        case 'DUPLICATE_ELEMENT':
            return doc.elements.length < CANVAS_MAX_ELEMENTS
                ? duplicateCanvasElement(doc, command.id, command.newId)
                : doc
        case 'REORDER_ELEMENT':
            return reorderCanvasElement(doc, command.id, command.direction)
        case 'SET_BACKGROUND':
            return setCanvasBackground(doc, command.background)
        case 'RESIZE_ARTBOARD':
            return resizeCanvasDocument(doc, command)
        default: {
            // Exhaustiveness check; unknown commands (e.g. malformed AI output) are no-ops at runtime.
            const unhandled: never = command
            void unhandled
            return doc
        }
    }
}
