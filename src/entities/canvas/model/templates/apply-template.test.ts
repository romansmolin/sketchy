import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from '../canvas-document.schema'
import { updateCanvasElement } from '../canvas-operations'
import { CANVAS_PRESETS } from '../canvas-presets'
import type { CanvasDocument, CanvasImageContent, CanvasImageElement, CanvasTextElement } from '../types'
import { applyTemplate, pickTemplateLayout } from './apply-template'
import { BUILT_IN_TEMPLATES, getCanvasTemplate } from './built-in-templates'
import { extractTemplateBindings } from './extract-template-bindings'
import { parseCanvasTemplate } from './template.schema'

const photo: CanvasImageContent = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version', versionId: 'v1' },
    naturalWidth: 3000,
    naturalHeight: 2000,
}

function deepFreeze<T>(value: T): T {
    if (value && typeof value === 'object') {
        Object.values(value).forEach(deepFreeze)
        Object.freeze(value)
    }
    return value
}

function sequentialIds() {
    let next = 0
    return () => `el-${++next}`
}

const texts = (doc: CanvasDocument) =>
    doc.elements.filter((element): element is CanvasTextElement => element.type === 'text')
const images = (doc: CanvasDocument) =>
    doc.elements.filter((element): element is CanvasImageElement => element.type === 'image')

describe('built-in templates', () => {
    it('are valid template data', () => {
        for (const template of BUILT_IN_TEMPLATES) {
            expect(parseCanvasTemplate(template), template.id).toEqual(template)
            expect(CANVAS_PRESETS.some((preset) => preset.id === template.defaultPresetId), template.id).toBe(true)
        }
        expect(new Set(BUILT_IN_TEMPLATES.map((template) => template.id)).size).toBe(BUILT_IN_TEMPLATES.length)
    })

    it('cover every category', () => {
        const categories = new Set(BUILT_IN_TEMPLATES.map((template) => template.category))
        expect([...categories].sort()).toEqual(['banner', 'meme', 'thumbnail'])
    })

    it('produce a valid document for every template × preset', () => {
        for (const template of BUILT_IN_TEMPLATES) {
            for (const preset of CANVAS_PRESETS) {
                const doc = applyTemplate(template, preset, { images: { 'primary-image': photo } })
                expect(parseCanvasDocument(doc), `${template.id} @ ${preset.id}`).not.toBeNull()
                expect(doc).toMatchObject({ width: preset.width, height: preset.height })
                expect(images(doc).length, `${template.id} @ ${preset.id}`).toBeGreaterThan(0)
            }
        }
    })
})

describe('applyTemplate', () => {
    const meme = getCanvasTemplate('meme-classic')!
    const overlay = getCanvasTemplate('banner-bold-overlay')!

    it('fills typed placeholders', () => {
        const doc = applyTemplate(meme, { width: 1080, height: 1080 }, {
            images: { 'primary-image': photo },
            texts: { 'top-text': 'When the build passes', 'bottom-text': 'On the first try' },
        })
        expect(texts(doc).map((element) => element.text)).toEqual(['When the build passes', 'On the first try'])
        expect(images(doc)[0]).toMatchObject({ src: photo.src, x: 0, y: 0, width: 1080, height: 1080 })
        // Style comes from the template.
        expect(texts(doc)[0]).toMatchObject({ fontFamily: 'display', textTransform: 'uppercase', fontSize: 104 })
    })

    it('falls back between related text roles and to the default text', () => {
        const fromHeadline = applyTemplate(meme, { width: 1080, height: 1080 }, { texts: { headline: 'Hello' } })
        expect(texts(fromHeadline).map((element) => element.text)).toEqual(['Hello', 'Bottom text'])
    })

    it('omits optional placeholders without content and images without a source', () => {
        const doc = applyTemplate(overlay, { width: 1200, height: 627 }, { texts: { headline: 'Launch' } })
        expect(images(doc)).toHaveLength(0)
        expect(texts(doc).map((element) => element.text)).toEqual(['Launch', 'Learn more'])
    })

    it('scales text with the short side and keeps text styles proportional', () => {
        const small = applyTemplate(meme, { width: 540, height: 540 })
        const [top] = texts(small)
        expect(top.fontSize).toBe(52)
        expect(top.stroke).toEqual({ color: '#000000', width: 3 })
    })

    it('anchors bottom text to the bottom of its box', () => {
        const doc = applyTemplate(meme, { width: 1080, height: 1080 })
        const bottom = texts(doc)[1]
        expect(bottom.y + bottom.height).toBeCloseTo(0.97 * 1080, 1)
    })

    it('picks the layout by orientation with fallbacks', () => {
        const split = getCanvasTemplate('banner-split')!
        expect(pickTemplateLayout(split, { width: 1080, height: 1920 })).toBe(split.layouts.portrait)
        expect(pickTemplateLayout(split, { width: 1080, height: 1080 })).toBe(split.layouts.square)
        expect(pickTemplateLayout(meme, { width: 1080, height: 1920 })).toBe(meme.layouts.landscape)
    })

    it('is deterministic with an injected id factory', () => {
        const bindings = { images: { 'primary-image': photo } }
        const first = applyTemplate(overlay, { width: 1600, height: 900 }, bindings, { createId: sequentialIds() })
        const second = applyTemplate(overlay, { width: 1600, height: 900 }, bindings, { createId: sequentialIds() })
        expect(first).toEqual(second)
        expect(first.elements.map((element) => element.id)).toEqual(['el-1', 'el-2', 'el-3'])
    })

    it('never mutates the template, and edits to the result do not reach it', () => {
        const frozen = deepFreeze(structuredClone(overlay))
        const bindings = deepFreeze({ images: { 'primary-image': structuredClone(photo) } })
        const doc = applyTemplate(frozen, { width: 1200, height: 627 }, bindings)

        const [headline] = texts(doc)
        const edited = updateCanvasElement(doc, headline.id, {
            text: 'Changed',
            background: { color: '#ff0000', opacity: 1, padding: 4, radius: 0 },
        })
        expect(texts(edited)[0].text).toBe('Changed')
        expect(frozen).toEqual(overlay)
        // No shared nested objects with the template or the bindings.
        expect(images(doc)[0].source).not.toBe(bindings.images['primary-image'].source)
        expect(doc.background).not.toBe(frozen.layouts.landscape.background)
    })
})

describe('extractTemplateBindings', () => {
    it('takes the largest image and texts by font size', () => {
        const doc = applyTemplate(getCanvasTemplate('banner-bold-overlay')!, { width: 1200, height: 627 }, {
            images: { 'primary-image': photo },
            texts: { headline: 'Big', subtitle: 'Small', cta: 'Buy' },
        })
        expect(extractTemplateBindings(doc)).toEqual({
            images: { 'primary-image': photo },
            texts: { headline: 'Big', subtitle: 'Small', cta: 'Buy' },
        })
    })
})
