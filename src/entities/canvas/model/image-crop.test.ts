import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from './canvas-document.schema'
import { getImageFitPatch, getImageReplacePatch } from './canvas-elements'
import { updateCanvasElement } from './canvas-operations'
import {
    calculateImageCrop,
    clampImageCrop,
    DEFAULT_IMAGE_CROP,
    panImageCrop,
    resolveImageCrop,
    zoomImageCrop,
} from './image-crop'
import type { CanvasDocument, CanvasImageElement } from './types'

const image = (overrides: Partial<CanvasImageElement> = {}): CanvasImageElement => ({
    id: 'img',
    type: 'image',
    x: 0,
    y: 0,
    width: 1600,
    height: 900,
    rotation: 0,
    opacity: 1,
    src: 'https://bucket.s3.amazonaws.com/p/v1.png',
    source: { kind: 'project-version', versionId: 'v1' },
    naturalWidth: 1000,
    naturalHeight: 2000,
    ...overrides,
})

const doc = (element: CanvasImageElement): CanvasDocument => ({
    version: 1,
    width: 1600,
    height: 900,
    background: { type: 'transparent' },
    elements: [element],
})

const aspect = (rect: { width: number; height: number }) => rect.width / rect.height

describe('calculateImageCrop', () => {
    it('crops a portrait source to a landscape frame without stretching', () => {
        const rect = calculateImageCrop({ width: 1000, height: 2000 }, { width: 1600, height: 900 }, DEFAULT_IMAGE_CROP)
        expect(aspect(rect)).toBeCloseTo(1600 / 900, 6)
        expect(rect.width).toBeCloseTo(1000, 6)
        expect(rect.x).toBeCloseTo(0, 6)
        // Centered vertically.
        expect(rect.y + rect.height / 2).toBeCloseTo(1000, 6)
    })

    it('crops a landscape source to a portrait frame without stretching', () => {
        const rect = calculateImageCrop({ width: 3000, height: 1000 }, { width: 1080, height: 1920 }, DEFAULT_IMAGE_CROP)
        expect(aspect(rect)).toBeCloseTo(1080 / 1920, 6)
        expect(rect.height).toBeCloseTo(1000, 6)
        expect(rect.x + rect.width / 2).toBeCloseTo(1500, 6)
    })

    it('keeps the rect inside the source for extreme focus and zoom', () => {
        const source = { width: 1000, height: 2000 }
        const rect = calculateImageCrop(source, { width: 500, height: 500 }, { focusX: 1, focusY: 0, zoom: 4 })
        expect(rect.x).toBeGreaterThanOrEqual(0)
        expect(rect.y).toBeGreaterThanOrEqual(0)
        expect(rect.x + rect.width).toBeLessThanOrEqual(source.width + 1e-9)
        expect(rect.width).toBeCloseTo(250, 6)
        expect(aspect(rect)).toBeCloseTo(1, 6)
    })

    it('matches the natural image exactly when the frame has the natural aspect', () => {
        const rect = calculateImageCrop({ width: 1000, height: 2000 }, { width: 250, height: 500 }, DEFAULT_IMAGE_CROP)
        expect(rect).toEqual({ x: 0, y: 0, width: 1000, height: 2000 })
    })
})

describe('crop editing', () => {
    it('defaults a legacy element without crop to centered cover', () => {
        expect(resolveImageCrop(image())).toEqual({ focusX: 0.5, focusY: 0.5, zoom: 1 })
    })

    it('pans inside the frame and clamps at the source edge', () => {
        const element = image()
        // Dragging the image up reveals lower parts: focus moves down.
        const down = panImageCrop(element, 0, -100)
        expect(down.focusY).toBeGreaterThan(0.5)
        // A huge drag stops at the edge where the visible rect touches the bottom.
        const edge = panImageCrop(element, 0, -1e6)
        const rect = calculateImageCrop({ width: 1000, height: 2000 }, element, edge)
        expect(rect.y + rect.height).toBeCloseTo(2000, 6)
        // No horizontal range: the source width is fully visible.
        expect(panImageCrop(element, 500, 0).focusX).toBeCloseTo(0.5, 6)
    })

    it('zoom is clamped to 1..10 and re-clamps the focus', () => {
        const element = image({ crop: { focusX: 0.5, focusY: 0.9, zoom: 3 } })
        expect(zoomImageCrop(element, 0.2).zoom).toBe(1)
        expect(zoomImageCrop(element, 50).zoom).toBe(10)
        const zoomedOut = zoomImageCrop(element, 1)
        const clamped = clampImageCrop({ width: 1000, height: 2000 }, element, zoomedOut)
        expect(zoomedOut).toEqual(clamped)
    })
})

describe('crop persistence', () => {
    it('survives a JSON round-trip through the schema', () => {
        const withCrop = doc(image({ crop: { focusX: 0.25, focusY: 0.75, zoom: 2.5 } }))
        const parsed = parseCanvasDocument(JSON.parse(JSON.stringify(withCrop)))
        expect(parsed).toEqual(withCrop)
    })

    it('still loads documents saved before the crop field existed', () => {
        const legacy = doc(image())
        expect(parseCanvasDocument(JSON.parse(JSON.stringify(legacy)))).toEqual(legacy)
    })

    it('rejects out-of-range crops', () => {
        expect(parseCanvasDocument(doc(image({ crop: { focusX: 2, focusY: 0.5, zoom: 1 } })))).toBeNull()
        expect(parseCanvasDocument(doc(image({ crop: { focusX: 0.5, focusY: 0.5, zoom: 0.5 } })))).toBeNull()
    })

    it('patches crop, clamps values and clears it with null', () => {
        const start = doc(image())
        const cropped = updateCanvasElement(start, 'img', { crop: { focusX: 0.2, focusY: 1.4, zoom: 20 } })
        expect((cropped.elements[0] as CanvasImageElement).crop).toEqual({ focusX: 0.2, focusY: 1, zoom: 10 })
        // Same value again is a no-op (same reference).
        expect(updateCanvasElement(cropped, 'img', { crop: { focusX: 0.2, focusY: 1, zoom: 10 } })).toBe(cropped)
        const cleared = updateCanvasElement(cropped, 'img', { crop: null })
        expect('crop' in cleared.elements[0]).toBe(false)
    })

    it('fill makes the frame the artboard and resets the crop; replace keeps the frame', () => {
        const element = image({ width: 300, height: 600, crop: { focusX: 0.3, focusY: 0.3, zoom: 2 } })
        const filled = updateCanvasElement(doc(element), 'img', getImageFitPatch(element, doc(element), 'fill'))
        expect(filled.elements[0]).toMatchObject({ x: 0, y: 0, width: 1600, height: 900 })
        expect('crop' in filled.elements[0]).toBe(false)

        const replaced = updateCanvasElement(
            doc(element),
            'img',
            getImageReplacePatch({
                src: 'https://bucket.s3.amazonaws.com/p/v2.png',
                source: { kind: 'project-version', versionId: 'v2' },
                naturalWidth: 4000,
                naturalHeight: 1000,
            })
        )
        expect(replaced.elements[0]).toMatchObject({ width: 300, height: 600, naturalWidth: 4000 })
        expect('crop' in replaced.elements[0]).toBe(false)
    })
})
