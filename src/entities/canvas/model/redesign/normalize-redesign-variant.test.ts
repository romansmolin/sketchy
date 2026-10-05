import { describe, expect, it } from 'vitest'
import type { CanvasDocument, CanvasImageElement, CanvasTextElement } from '../types'
import { normalizeRedesignVariant } from './normalize-redesign-variant'

const IMAGE_URL = 'https://bucket.s3.eu-central-1.amazonaws.com/projects/u/p/v1.png'

const image: CanvasImageElement = {
    id: 'img',
    type: 'image',
    x: 0,
    y: 0,
    width: 800,
    height: 400,
    rotation: 0,
    opacity: 1,
    src: IMAGE_URL,
    source: { kind: 'project-version', versionId: 'v1' },
    naturalWidth: 1600,
    naturalHeight: 800,
}

const headline: CanvasTextElement = {
    id: 'title',
    type: 'text',
    x: 40,
    y: 500,
    width: 700,
    height: 58,
    rotation: 0,
    opacity: 1,
    text: 'Summer sale -20% only $49',
    fontFamily: 'sans',
    fontSize: 48,
    fontWeight: 700,
    align: 'left',
    fill: '#111111',
    lineHeight: 1.2,
}

const source: CanvasDocument = {
    version: 1,
    width: 800,
    height: 800,
    background: { type: 'solid', color: '#ffffff' },
    elements: [image, headline],
}

function deepFreeze<T>(value: T): T {
    if (value && typeof value === 'object') {
        Object.values(value).forEach(deepFreeze)
        Object.freeze(value)
    }
    return value
}

/** A well-formed AI variant; tests override single fields. */
function rawVariant(overrides: { elements?: unknown[]; background?: unknown } = {}) {
    return {
        title: 'Clean',
        description: 'Minimal layout with generous whitespace',
        background: overrides.background ?? { type: 'solid', color: '#f5f1ea' },
        elements: overrides.elements ?? [
            { id: 'img', type: 'image', x: 100, y: 80, width: 600, height: 300, rotation: 0, opacity: 1 },
            {
                id: 'title',
                type: 'text',
                x: 100,
                y: 440,
                width: 600,
                height: 120,
                rotation: 0,
                opacity: 1,
                text: 'Summer sale: -20%, only $49',
                fontFamily: 'serif',
                fontSize: 64,
                fontWeight: 700,
                align: 'center',
                fill: '#1a1a1a',
                lineHeight: 1.1,
            },
        ],
    }
}

const withText = (patch: Record<string, unknown>) => {
    const variant = rawVariant()
    return rawVariant({ elements: [variant.elements[0], { ...(variant.elements[1] as object), ...patch }] })
}

const options = { instruction: null, index: 0 }

describe('normalizeRedesignVariant', () => {
    it('accepts a valid variant and keeps the source canvas size and image asset', () => {
        const result = normalizeRedesignVariant(rawVariant(), source, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return

        expect(result.title).toBe('Clean')
        expect(result.document.width).toBe(800)
        expect(result.document.height).toBe(800)
        expect(result.document.background).toEqual({ type: 'solid', color: '#f5f1ea' })

        const img = result.document.elements.find((element) => element.id === 'img') as CanvasImageElement
        expect(img.src).toBe(IMAGE_URL)
        expect(img.source).toEqual({ kind: 'project-version', versionId: 'v1' })
        expect(img.naturalWidth).toBe(1600)
    })

    it('does not mutate the source document', () => {
        const frozen = deepFreeze(structuredClone(source))
        const result = normalizeRedesignVariant(rawVariant(), frozen, options)
        expect(result.ok).toBe(true)
        expect(frozen).toEqual(source)
    })

    it('rejects an unknown element type', () => {
        const variant = rawVariant()
        const result = normalizeRedesignVariant(
            rawVariant({ elements: [...variant.elements, { id: 'shape', type: 'rect', x: 0, y: 0, width: 10, height: 10 }] }),
            source,
            options
        )
        expect(result).toMatchObject({ ok: false })
    })

    it('falls back to sans for an unsupported font', () => {
        const result = normalizeRedesignVariant(withText({ fontFamily: 'Comic Sans' }), source, options)
        expect(result.ok && (result.document.elements[1] as CanvasTextElement).fontFamily).toBe('sans')
    })

    it.each([0, -10, Number.NaN, 'wide'])('rejects invalid width %s', (width) => {
        expect(normalizeRedesignVariant(withText({ width }), source, options).ok).toBe(false)
    })

    it('rejects an image the source does not contain', () => {
        const variant = rawVariant()
        const result = normalizeRedesignVariant(
            rawVariant({
                elements: [...variant.elements, { id: 'other', type: 'image', x: 0, y: 0, width: 10, height: 10 }],
            }),
            source,
            options
        )
        expect(result.ok).toBe(false)
    })

    it('rejects a variant that drops a source image', () => {
        const variant = rawVariant()
        expect(normalizeRedesignVariant(rawVariant({ elements: [variant.elements[1]] }), source, options).ok).toBe(false)
    })

    it('rejects duplicate ids', () => {
        const variant = rawVariant()
        const result = normalizeRedesignVariant(
            rawVariant({ elements: [...variant.elements, { ...(variant.elements[1] as object), y: 700 }] }),
            source,
            options
        )
        expect(result.ok).toBe(false)
    })

    it('rejects changed prices and percentages unless the user asked for a rewrite', () => {
        const changed = withText({ text: 'Summer sale -30% only $59' })
        expect(normalizeRedesignVariant(changed, source, options).ok).toBe(false)
        expect(normalizeRedesignVariant(changed, source, { instruction: 'Change the price to $59', index: 0 }).ok).toBe(true)
    })

    it('clamps an element that is entirely outside the canvas', () => {
        const result = normalizeRedesignVariant(withText({ x: 5000, y: -900 }), source, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const text = result.document.elements[1]
        expect(text.x).toBe(200)
        expect(text.y).toBe(0)
    })

    it('clamps an extreme font size', () => {
        const result = normalizeRedesignVariant(withText({ fontSize: 5000 }), source, options)
        expect(result.ok && (result.document.elements[1] as CanvasTextElement).fontSize).toBe(800)
    })

    it('expands short hex colors and rejects named colors', () => {
        const short = normalizeRedesignVariant(withText({ fill: '#abc' }), source, options)
        expect(short.ok && (short.document.elements[1] as CanvasTextElement).fill).toBe('#aabbcc')
        expect(normalizeRedesignVariant(withText({ fill: 'red' }), source, options).ok).toBe(false)
    })

    it('keeps the image aspect ratio inside the proposed box', () => {
        const variant = rawVariant()
        const result = normalizeRedesignVariant(
            rawVariant({
                elements: [
                    { id: 'img', type: 'image', x: 100, y: 100, width: 400, height: 400, rotation: 0, opacity: 1 },
                    variant.elements[1],
                ],
            }),
            source,
            options
        )
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const img = result.document.elements[0]
        expect(img.width).toBe(400)
        expect(img.height).toBe(200)
        expect(img.y).toBe(200)
    })

    it('keeps geometry of locked source elements', () => {
        const locked: CanvasDocument = { ...source, elements: [{ ...image, locked: true }, headline] }
        const result = normalizeRedesignVariant(rawVariant(), locked, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        expect(result.document.elements[0]).toMatchObject({ x: 0, y: 0, width: 800, height: 400, locked: true })
    })

    it('rejects non-object input', () => {
        expect(normalizeRedesignVariant('nope', source, options).ok).toBe(false)
        expect(normalizeRedesignVariant({ elements: 'x' }, source, options).ok).toBe(false)
    })
    it('keeps the source image crop', () => {
        const cropped = { ...source, elements: [{ ...image, crop: { focusX: 0.3, focusY: 0.6, zoom: 1.5 } }, headline] }
        const result = normalizeRedesignVariant(rawVariant(), cropped, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const img = result.document.elements.find((element) => element.id === 'img') as CanvasImageElement
        expect(img.crop).toEqual({ focusX: 0.3, focusY: 0.6, zoom: 1.5 })
    })

    it('carries text case and effects over, scaled to the new font size', () => {
        const styled: CanvasTextElement = {
            ...headline,
            textTransform: 'uppercase',
            stroke: { color: '#000000', width: 4 },
            background: { color: '#ffffff', opacity: 0.8, padding: 12, radius: 6 },
        }
        const result = normalizeRedesignVariant(rawVariant(), { ...source, elements: [image, styled] }, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const title = result.document.elements.find((element) => element.id === 'title') as CanvasTextElement
        // Variant font 64 vs source 48.
        expect(title.textTransform).toBe('uppercase')
        expect(title.stroke).toEqual({ color: '#000000', width: 5.33 })
        expect(title.background).toEqual({ color: '#ffffff', opacity: 0.8, padding: 16, radius: 8 })
        expect(title.shadow).toBeUndefined()
        expect('shadow' in title).toBe(false)
    })
    it('keeps template slots of texts and images', () => {
        const slotted = {
            ...source,
            elements: [{ ...image, slot: 'primary-image' as const }, { ...headline, slot: 'headline' as const }],
        }
        const result = normalizeRedesignVariant(rawVariant(), slotted, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        expect(result.document.elements.map((element) => element.slot)).toEqual(['primary-image', 'headline'])
    })
})
