export type ViewFit = {
    /** Screen pixels per artboard pixel. */
    scale: number
    /** Screen-space position of the artboard's top-left corner. */
    offsetX: number
    offsetY: number
}

export type ComputeFitInput = {
    containerWidth: number
    containerHeight: number
    artboardWidth: number
    artboardHeight: number
    padding: number
}

/**
 * Fits the artboard inside the container with `padding` on every side and
 * centers it. Returns `null` when any dimension is non-positive (nothing to draw).
 */
export function computeFit({
    containerWidth,
    containerHeight,
    artboardWidth,
    artboardHeight,
    padding,
}: ComputeFitInput): ViewFit | null {
    if (containerWidth <= 0 || containerHeight <= 0 || artboardWidth <= 0 || artboardHeight <= 0) {
        return null
    }

    // Never let padding eat more than half of either axis.
    const pad = Math.max(0, Math.min(padding, containerWidth / 4, containerHeight / 4))
    const scale = Math.min((containerWidth - pad * 2) / artboardWidth, (containerHeight - pad * 2) / artboardHeight)

    if (!Number.isFinite(scale) || scale <= 0) return null

    return {
        scale,
        offsetX: (containerWidth - artboardWidth * scale) / 2,
        offsetY: (containerHeight - artboardHeight * scale) / 2,
    }
}
