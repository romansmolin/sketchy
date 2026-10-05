import { describe, expect, it } from 'vitest'
import { applyHistoryCommand, createCanvasHistory, redoHistory, undoHistory } from './canvas-history'
import { parseCanvasDocument } from './canvas-document.schema'
import { getCanvasPreset } from './canvas-presets'
import { isBackgroundImage, resizeCanvasDocument } from './resize-canvas-document'
import type { CanvasDocument, CanvasElement, CanvasImageElement, CanvasTextElement } from './types'

const background: CanvasImageElement = {
    id: 'bg',
    type: 'image',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    rotation: 0,
    opacity: 1,
    src: 'https://bucket.s3.amazonaws.com/p/v1.png',
    source: { kind: 'project-version', versionId: 'v1' },
    naturalWidth: 2000,
    naturalHeight: 2000,
    crop: { focusX: 0.4, focusY: 0.6, zoom: 1.2 },
}

const headline: CanvasTextElement = {
    id: 'title',
    type: 'text',
    x: 140,
    y: 800,
    width: 800,
    height: 120,
    rotation: 0,
    opacity: 1,
    text: 'Summer sale',
    fontFamily: 'display',
    fontSize: 100,
    fontWeight: 400,
    align: 'center',
    fill: '#ffffff',
    lineHeight: 1.2,
    stroke: { color: '#000000', width: 8 },
    background: { color: '#000000', opacity: 0.5, padding: 20, radius: 12 },
}

const logo: CanvasImageElement = {
    ...background,
    id: 'logo',
    x: 40,
    y: 40,
    width: 200,
    height: 100,
    naturalWidth: 400,
    naturalHeight: 200,
    crop: undefined,
}

const square: CanvasDocument = {
    version: 1,
    width: 1080,
    height: 1080,
    background: { type: 'solid', color: '#ffffff' },
    elements: [background, headline, logo],
}

function expectInside(element: CanvasElement, doc: CanvasDocument) {
    expect(element.x).toBeGreaterThanOrEqual(-0.01)
    expect(element.y).toBeGreaterThanOrEqual(-0.01)
    expect(element.x + element.width).toBeLessThanOrEqual(doc.width + 0.01)
    expect(element.y + element.height).toBeLessThanOrEqual(doc.height + 0.01)
}

const byId = (doc: CanvasDocument, id: string) => doc.elements.find((element) => element.id === id)!

describe('resizeCanvasDocument', () => {
    it('square → portrait: background goes full-bleed with its crop, others keep relative position', () => {
        const story = getCanvasPreset('instagram-story')!
        const result = resizeCanvasDocument(square, story)

        expect(result).toMatchObject({ width: 1080, height: 1920 })
        expect(byId(result, 'bg')).toMatchObject({ x: 0, y: 0, width: 1080, height: 1920, crop: background.crop })

        const title = byId(result, 'title') as CanvasTextElement
        // Center moves proportionally: 860/1080 of the height.
        expect(title.y + title.height / 2).toBeCloseTo((860 / 1080) * 1920, 0)
        // Uniform scale: text never grows beyond the narrower axis change + fits the width.
        expect(title.width / title.fontSize).toBeCloseTo(headline.width / headline.fontSize, 6)
        expect(parseCanvasDocument(result)).not.toBeNull()
        for (const element of result.elements) expectInside(element, result)
    })

    it('portrait → landscape: nothing is stretched per axis and everything stays inside', () => {
        const portrait = resizeCanvasDocument(square, { width: 1080, height: 1920 })
        const landscape = resizeCanvasDocument(portrait, getCanvasPreset('x-post')!)

        expect(landscape).toMatchObject({ width: 1600, height: 900 })
        const resizedLogo = byId(landscape, 'logo') as CanvasImageElement
        expect(resizedLogo.width / resizedLogo.height).toBeCloseTo(2, 3)
        const title = byId(landscape, 'title') as CanvasTextElement
        // Text styles scale with the font.
        expect(title.stroke!.width / title.fontSize).toBeCloseTo(8 / 100, 2)
        expect(title.background!.padding / title.fontSize).toBeCloseTo(20 / 100, 2)
        for (const element of landscape.elements) expectInside(element, landscape)
        expect(parseCanvasDocument(landscape)).not.toBeNull()
    })

    it('shrinks elements that no longer fit the new artboard', () => {
        const wide: CanvasDocument = {
            ...square,
            width: 1600,
            height: 900,
            elements: [{ ...headline, x: 50, y: 400, width: 1500, height: 100 }],
        }
        const tall = resizeCanvasDocument(wide, { width: 1080, height: 1920 })
        const title = tall.elements[0]
        expect(title.width).toBeLessThanOrEqual(1080 * 0.92 + 0.01)
        expectInside(title, tall)
    })

    it('returns the same reference for an unchanged size', () => {
        expect(resizeCanvasDocument(square, { width: 1080, height: 1080 })).toBe(square)
    })

    it('does not mutate the input document', () => {
        const snapshot = JSON.parse(JSON.stringify(square))
        resizeCanvasDocument(square, { width: 1200, height: 627 })
        expect(JSON.parse(JSON.stringify(square))).toEqual(snapshot)
    })

    it('detects background images only when unrotated and covering the artboard', () => {
        expect(isBackgroundImage(background, square)).toBe(true)
        expect(isBackgroundImage({ ...background, rotation: 10 }, square)).toBe(false)
        expect(isBackgroundImage(logo, square)).toBe(false)
    })

    it('is one undo/redo step through history', () => {
        const start = createCanvasHistory(square)
        const resized = applyHistoryCommand(start, { type: 'RESIZE_ARTBOARD', width: 1200, height: 627 }, 1)
        expect(resized.present).toMatchObject({ width: 1200, height: 627 })
        expect(resized.past).toHaveLength(1)

        const undone = undoHistory(resized)
        expect(undone.present).toBe(square)
        expect(redoHistory(undone).present).toBe(resized.present)
    })
})
