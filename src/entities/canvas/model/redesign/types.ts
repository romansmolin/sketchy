import type { CanvasDocument } from '../types'

/** One AI redesign proposal: a complete, validated document for the same canvas. */
export interface CanvasRedesignVariant {
    id: string
    title: string
    description: string
    document: CanvasDocument
}
