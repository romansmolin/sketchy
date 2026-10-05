import type { ViewFit } from './compute-fit'

/** Longest side, in output pixels, an export may have. */
export const MAX_EXPORT_SIDE = 8192

// Konva floors `size * pixelRatio` when it allocates the bitmap, so a ratio a
// hair too small (float error) would drop the last row / column.
const RATIO_EPSILON = 1e-9

export type ArtboardExportRect = {
    /** Stage-space rect covering exactly the artboard. */
    x: number
    y: number
    width: number
    height: number
    /** Pixel ratio to pass to Konva (relative to stage pixels). */
    pixelRatio: number
    /** Resulting bitmap size. */
    outputWidth: number
    outputHeight: number
}

export type ArtboardExportRectInput = {
    fit: ViewFit
    artboardWidth: number
    artboardHeight: number
    /** Relative to artboard pixels (1 = artboard size). */
    pixelRatio: number
}

/**
 * The artboard is drawn at `fit.scale` inside the stage, so exporting its
 * stage rect with `pixelRatio / fit.scale` yields `artboard × pixelRatio` pixels.
 * Returns `null` for invalid input.
 */
export function computeArtboardExportRect({
    fit,
    artboardWidth,
    artboardHeight,
    pixelRatio,
}: ArtboardExportRectInput): ArtboardExportRect | null {
    if (!(pixelRatio > 0) || !(fit.scale > 0) || !(artboardWidth > 0) || !(artboardHeight > 0)) return null
    if (!Number.isFinite(pixelRatio)) return null

    return {
        x: fit.offsetX,
        y: fit.offsetY,
        width: artboardWidth * fit.scale,
        height: artboardHeight * fit.scale,
        pixelRatio: (pixelRatio / fit.scale) * (1 + RATIO_EPSILON),
        outputWidth: Math.floor(artboardWidth * pixelRatio + 1e-6),
        outputHeight: Math.floor(artboardHeight * pixelRatio + 1e-6),
    }
}

export function isExportTooLarge(rect: Pick<ArtboardExportRect, 'outputWidth' | 'outputHeight'>): boolean {
    return Math.max(rect.outputWidth, rect.outputHeight) > MAX_EXPORT_SIDE
}
