import type {
    CanvasBackground,
    CanvasDocument,
    CanvasFontFamily,
    CanvasFontWeight,
    CanvasTextAlign,
} from './types'

interface CanvasElementSummaryBase {
    id: string
    x: number
    y: number
    width: number
    height: number
    rotation: number
    opacity: number
    locked?: boolean
}

/** Compact, AI-facing description of one element. Never contains asset URLs. */
export type CanvasElementSummary =
    | (CanvasElementSummaryBase & { type: 'image'; aspectRatio: number })
    | (CanvasElementSummaryBase & {
          type: 'text'
          text: string
          fontFamily: CanvasFontFamily
          fontSize: number
          fontWeight: CanvasFontWeight
          align: CanvasTextAlign
          fill: string
          lineHeight: number
      })

export interface CanvasDocumentSummary {
    canvas: { width: number; height: number }
    background: CanvasBackground
    /** z-order: first is the bottom-most element. */
    elements: CanvasElementSummary[]
}

const round = (value: number, digits = 1) => {
    const factor = 10 ** digits
    return Math.round(value * factor) / factor
}

/**
 * AI-facing view of a document: geometry and styles, no URLs or storage keys.
 * Shared by every AI flow that reads the canvas (redesign now, chat → canvas commands later).
 */
export function summarizeCanvasDocument(document: CanvasDocument): CanvasDocumentSummary {
    const elements = document.elements.map((element): CanvasElementSummary => {
        const base = {
            id: element.id,
            x: round(element.x),
            y: round(element.y),
            width: round(element.width),
            height: round(element.height),
            rotation: round(element.rotation),
            opacity: round(element.opacity, 2),
            ...(element.locked ? { locked: true } : {}),
        }
        if (element.type === 'image') {
            return { ...base, type: 'image', aspectRatio: round(element.width / element.height, 3) }
        }
        return {
            ...base,
            type: 'text',
            text: element.text,
            fontFamily: element.fontFamily,
            fontSize: round(element.fontSize),
            fontWeight: element.fontWeight,
            align: element.align,
            fill: element.fill,
            lineHeight: round(element.lineHeight, 2),
        }
    })

    return {
        canvas: { width: document.width, height: document.height },
        background: document.background,
        elements,
    }
}
