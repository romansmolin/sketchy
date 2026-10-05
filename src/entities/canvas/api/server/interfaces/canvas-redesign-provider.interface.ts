import type { CanvasDocumentSummary } from '../../../model/summarize-canvas-document'

export interface CanvasRedesignRequest {
    context: CanvasDocumentSummary
    /** Low-resolution render of the current canvas. */
    preview: { buffer: Buffer; mimeType: 'image/png' }
    /** User's instruction; null means a general professional redesign. */
    instruction: string | null
    variantCount: number
}

/** Generates redesign proposals. Output is untrusted and must be normalized before use. */
export interface ICanvasRedesignProvider {
    generate(input: CanvasRedesignRequest): Promise<{ variants: unknown[] }>
}
