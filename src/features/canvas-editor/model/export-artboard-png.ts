import type Konva from 'konva'
import { CanvasExportError, toCanvasExportError } from './canvas-export-error'
import type { ViewFit } from './compute-fit'
import { computeArtboardExportRect, isExportTooLarge } from './export-rect'

export type ExportArtboardPngInput = {
    /** Layer holding only the artboard background + elements (no selection chrome, no checkerboard). */
    contentLayer: Konva.Layer
    /** Layers that must never reach the output (Transformer, checkerboard). Hidden while rendering. */
    chromeLayers: readonly (Konva.Layer | null)[]
    fit: ViewFit
    artboardWidth: number
    artboardHeight: number
    pixelRatio: number
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        try {
            // A tainted canvas throws a SecurityError synchronously here.
            canvas.toBlob((blob) => {
                if (blob) resolve(blob)
                else reject(new CanvasExportError('failed'))
            }, 'image/png')
        } catch (error) {
            reject(error)
        }
    })
}

/**
 * Renders exactly the artboard rect (stage coordinates) to a PNG. Only the
 * content layer is drawn; chrome layers are additionally hidden for the
 * synchronous render and restored in `finally`. Transparent backgrounds keep alpha.
 */
export async function exportArtboardPng({
    contentLayer,
    chromeLayers,
    fit,
    artboardWidth,
    artboardHeight,
    pixelRatio,
}: ExportArtboardPngInput): Promise<Blob> {
    const rect = computeArtboardExportRect({ fit, artboardWidth, artboardHeight, pixelRatio })
    if (!rect) throw new CanvasExportError('failed')
    if (isExportTooLarge(rect)) throw new CanvasExportError('too-large')

    const hidden = chromeLayers.filter((layer): layer is Konva.Layer => !!layer && layer.visible())
    let canvas: HTMLCanvasElement
    try {
        hidden.forEach((layer) => layer.visible(false))
        canvas = contentLayer.toCanvas({
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            pixelRatio: rect.pixelRatio,
        })
    } catch (error) {
        throw toCanvasExportError(error)
    } finally {
        hidden.forEach((layer) => layer.visible(true))
        contentLayer.getStage()?.batchDraw()
    }

    try {
        return await canvasToPngBlob(canvas)
    } catch (error) {
        throw toCanvasExportError(error)
    }
}
