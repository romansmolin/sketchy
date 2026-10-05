import type { CanvasElementGeometryPatch } from '@/entities/canvas'

/** Smallest stored element size, in artboard pixels. */
export const MIN_ELEMENT_SIZE = 1

/** Smallest box the Transformer may produce, in screen pixels. */
export const MIN_TRANSFORM_SCREEN_SIZE = 8

export type TransformedNodeAttrs = {
    x: number
    y: number
    width: number
    height: number
    rotation: number
    scaleX: number
    scaleY: number
}

/**
 * Folds a Transformer's `scaleX/scaleY` into `width/height` so the document
 * never stores scale. The caller must reset the node's scale to 1.
 */
export function normalizeTransform(attrs: TransformedNodeAttrs): Required<CanvasElementGeometryPatch> {
    return {
        x: attrs.x,
        y: attrs.y,
        width: Math.max(MIN_ELEMENT_SIZE, attrs.width * Math.abs(attrs.scaleX)),
        height: Math.max(MIN_ELEMENT_SIZE, attrs.height * Math.abs(attrs.scaleY)),
        rotation: attrs.rotation,
    }
}

type Box = { width: number; height: number }

/**
 * `boundBoxFunc` helper. Transformer boxes are in absolute (screen) space,
 * so the view scale is already applied; returning `oldBox` rejects the step.
 * Negative sizes (a flip) are rejected too.
 */
export function limitTransformBox<T extends Box>(oldBox: T, newBox: T, minSize = MIN_TRANSFORM_SCREEN_SIZE): T {
    if (newBox.width < minSize || newBox.height < minSize) return oldBox
    return newBox
}
