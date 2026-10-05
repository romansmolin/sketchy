import { CANVAS_MAX_ARTBOARD_SIDE, CANVAS_MAX_ELEMENT_SIDE } from './canvas-document.schema'
import { scaleTextStyle } from './text-style'
import type { CanvasDocument, CanvasElement, CanvasSize } from './types'

/** An unrotated image covering at least this share of both artboard axes is treated as the background. */
export const BACKGROUND_IMAGE_COVERAGE = 0.9
/** Elements that get shrunk to fit keep this margin (share of the short artboard side). */
const FIT_MARGIN_RATIO = 0.04

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const round2 = (value: number) => Math.round(value * 100) / 100

interface Box {
    centerX: number
    centerY: number
    /** Axis-aligned bounds of the rotated element. */
    boundsWidth: number
    boundsHeight: number
}

function rotatedBox(x: number, y: number, width: number, height: number, rotation: number): Box {
    // x/y is the rotation origin (top-left corner before rotation).
    const radians = (rotation * Math.PI) / 180
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    return {
        centerX: x + (width / 2) * cos - (height / 2) * sin,
        centerY: y + (width / 2) * sin + (height / 2) * cos,
        boundsWidth: Math.abs(width * cos) + Math.abs(height * sin),
        boundsHeight: Math.abs(width * sin) + Math.abs(height * cos),
    }
}

function originFromCenter(centerX: number, centerY: number, width: number, height: number, rotation: number) {
    const radians = (rotation * Math.PI) / 180
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    return {
        x: centerX - ((width / 2) * cos - (height / 2) * sin),
        y: centerY - ((width / 2) * sin + (height / 2) * cos),
    }
}

function coveredSpan(start: number, size: number, total: number): number {
    return Math.max(0, Math.min(start + size, total) - Math.max(start, 0))
}

export function isBackgroundImage(element: CanvasElement, doc: CanvasSize): boolean {
    if (element.type !== 'image' || element.rotation % 360 !== 0) return false
    return (
        coveredSpan(element.x, element.width, doc.width) >= doc.width * BACKGROUND_IMAGE_COVERAGE &&
        coveredSpan(element.y, element.height, doc.height) >= doc.height * BACKGROUND_IMAGE_COVERAGE
    )
}

const TOLERANCE = 0.5

function isInside(box: Box, doc: CanvasSize): boolean {
    return (
        box.centerX - box.boundsWidth / 2 >= -TOLERANCE &&
        box.centerY - box.boundsHeight / 2 >= -TOLERANCE &&
        box.centerX + box.boundsWidth / 2 <= doc.width + TOLERANCE &&
        box.centerY + box.boundsHeight / 2 <= doc.height + TOLERANCE
    )
}

function clampSide(value: number): number {
    return clamp(round2(value), 1, CANVAS_MAX_ELEMENT_SIDE)
}

function resizeElement(element: CanvasElement, from: CanvasSize, to: CanvasSize): CanvasElement {
    if (isBackgroundImage(element, from)) {
        // Full-bleed: the crop's focus/zoom re-covers the new frame, so nothing is stretched.
        return { ...element, x: 0, y: 0, width: to.width, height: to.height }
    }

    const sx = to.width / from.width
    const sy = to.height / from.height
    // Geometric mean keeps visual weight between the two axis scales; clamped so it never
    // exceeds either axis' change.
    const scale = clamp(Math.sqrt(sx * sy), Math.min(sx, sy), Math.max(sx, sy))

    const before = rotatedBox(element.x, element.y, element.width, element.height, element.rotation)
    const wasInside = isInside(before, from)

    let width = element.width * scale
    let height = element.height * scale
    let factor = scale

    // Shrink anything that no longer fits the new artboard (minus a margin).
    const margin = Math.min(to.width, to.height) * FIT_MARGIN_RATIO
    const after = rotatedBox(0, 0, width, height, element.rotation)
    const fit = Math.min(
        1,
        (to.width - 2 * margin) / after.boundsWidth,
        (to.height - 2 * margin) / after.boundsHeight
    )
    if (fit < 1) {
        width *= fit
        height *= fit
        factor *= fit
    }
    width = clampSide(width)
    height = clampSide(height)

    const bounds = rotatedBox(0, 0, width, height, element.rotation)
    let centerX = before.centerX * sx
    let centerY = before.centerY * sy
    if (wasInside) {
        centerX = clamp(centerX, bounds.boundsWidth / 2, to.width - bounds.boundsWidth / 2)
        centerY = clamp(centerY, bounds.boundsHeight / 2, to.height - bounds.boundsHeight / 2)
    } else {
        centerX = clamp(centerX, 0, to.width)
        centerY = clamp(centerY, 0, to.height)
    }
    const origin = originFromCenter(centerX, centerY, width, height, element.rotation)
    const geometry = { x: round2(origin.x), y: round2(origin.y), width, height }

    if (element.type === 'image') {
        return { ...element, ...geometry }
    }
    return {
        ...scaleTextStyle(element, factor),
        ...geometry,
        fontSize: clamp(round2(element.fontSize * factor), 1, 1000),
    }
}

/**
 * Changes the artboard size and re-lays out every element deterministically:
 * - a background image (see `isBackgroundImage`) becomes full-bleed and keeps its crop focus;
 * - other elements keep their relative center and scale uniformly (never stretched per axis);
 * - elements that were inside the artboard stay inside, shrinking when they no longer fit.
 * Returns `doc` (same reference) when the size is unchanged or invalid.
 */
export function resizeCanvasDocument(doc: CanvasDocument, size: CanvasSize): CanvasDocument {
    if (!Number.isFinite(size.width) || !Number.isFinite(size.height)) return doc
    const to = {
        width: clamp(Math.round(size.width), 1, CANVAS_MAX_ARTBOARD_SIDE),
        height: clamp(Math.round(size.height), 1, CANVAS_MAX_ARTBOARD_SIDE),
    }
    if (to.width === doc.width && to.height === doc.height) return doc

    return {
        ...doc,
        width: to.width,
        height: to.height,
        elements: doc.elements.map((element) => resizeElement(element, doc, to)),
    }
}
