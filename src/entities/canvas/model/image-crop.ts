import { CANVAS_CROP_MAX_ZOOM } from './canvas-document.schema'
import type { CanvasImageCrop, CanvasImageElement, CanvasSize } from './types'

export const DEFAULT_IMAGE_CROP: Readonly<CanvasImageCrop> = Object.freeze({ focusX: 0.5, focusY: 0.5, zoom: 1 })

/** Source rectangle in bitmap pixels (Konva's `crop` attribute). */
export interface ImageCropRect {
    x: number
    y: number
    width: number
    height: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function resolveImageCrop(element: Pick<CanvasImageElement, 'crop'>): CanvasImageCrop {
    return element.crop ?? DEFAULT_IMAGE_CROP
}

/** Bitmap pixels per artboard pixel is `1 / scale`; `scale` covers the frame, times zoom. */
function coverScale(source: CanvasSize, frame: CanvasSize, zoom: number): number {
    return Math.max(frame.width / source.width, frame.height / source.height) * zoom
}

/**
 * The part of the bitmap that fills the frame. Its aspect ratio always equals the frame's, so
 * the image is never stretched; it is always fully inside the bitmap.
 */
export function calculateImageCrop(source: CanvasSize, frame: CanvasSize, crop: CanvasImageCrop): ImageCropRect {
    const scale = coverScale(source, frame, clamp(crop.zoom, 1, CANVAS_CROP_MAX_ZOOM))
    const width = Math.min(source.width, frame.width / scale)
    const height = Math.min(source.height, frame.height / scale)
    const centerX = clamp(crop.focusX * source.width, width / 2, source.width - width / 2)
    const centerY = clamp(crop.focusY * source.height, height / 2, source.height - height / 2)
    return { x: centerX - width / 2, y: centerY - height / 2, width, height }
}

/** Normalizes a crop so the stored focus equals the rendered one (no "dead" pan range). */
export function clampImageCrop(source: CanvasSize, frame: CanvasSize, crop: CanvasImageCrop): CanvasImageCrop {
    const zoom = clamp(crop.zoom, 1, CANVAS_CROP_MAX_ZOOM)
    const rect = calculateImageCrop(source, frame, { ...crop, zoom })
    return {
        focusX: (rect.x + rect.width / 2) / source.width,
        focusY: (rect.y + rect.height / 2) / source.height,
        zoom,
    }
}

function sourceSize(element: CanvasImageElement): CanvasSize {
    return { width: element.naturalWidth, height: element.naturalHeight }
}

/**
 * Moves the bitmap inside its frame by an artboard-space drag delta (dragging right reveals more
 * of the left side). Rotation is ignored: the delta is applied in the element's local axes by the caller.
 */
export function panImageCrop(element: CanvasImageElement, dx: number, dy: number): CanvasImageCrop {
    const crop = resolveImageCrop(element)
    const source = sourceSize(element)
    const scale = coverScale(source, element, crop.zoom)
    return clampImageCrop(source, element, {
        focusX: crop.focusX - dx / scale / source.width,
        focusY: crop.focusY - dy / scale / source.height,
        zoom: crop.zoom,
    })
}

export function zoomImageCrop(element: CanvasImageElement, zoom: number): CanvasImageCrop {
    return clampImageCrop(sourceSize(element), element, { ...resolveImageCrop(element), zoom })
}
