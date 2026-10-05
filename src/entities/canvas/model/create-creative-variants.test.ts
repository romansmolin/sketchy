import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from './canvas-document.schema'
import { updateCanvasElement } from './canvas-operations'
import { CANVAS_PRESETS, getCanvasPreset } from './canvas-presets'
import { createCreativeVariants } from './create-creative-variants'
import { getCanvasTemplate } from './templates/built-in-templates'
import type { CanvasDocument, CanvasImageContent, CanvasImageElement, CanvasTextElement } from './types'

const photo: CanvasImageContent = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v2.png',
    source: { kind: 'project-version', versionId: 'v2' },
    naturalWidth: 2400,
    naturalHeight: 1600,
}

const base: CanvasDocument = {
    version: 1,
    width: 1080,
    height: 1080,
    background: { type: 'solid', color: '#ffffff' },
    elements: [
        {
            id: 'bg',
            type: 'image',
            x: 0,
            y: 0,
            width: 1080,
            height: 1080,
            rotation: 0,
            opacity: 1,
            src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
            source: { kind: 'project-version', versionId: 'v1' },
            naturalWidth: 1000,
            naturalHeight: 1000,
        },
        {
            id: 'title',
            type: 'text',
            x: 140,
            y: 820,
            width: 800,
            height: 96,
            rotation: 0,
            opacity: 1,
            text: 'Autumn drop',
            fontFamily: 'display',
            fontSize: 80,
            fontWeight: 400,
            align: 'center',
            fill: '#ffffff',
            lineHeight: 1.2,
            stroke: { color: '#000000', width: 4 },
        },
    ],
}

const presets = ['instagram-post', 'instagram-story', 'linkedin-post', 'youtube-thumbnail'].map(
    (id) => getCanvasPreset(id)!
)

function sequentialIds() {
    let next = 0
    return () => `id-${++next}`
}

const imagesOf = (doc: CanvasDocument) =>
    doc.elements.filter((element): element is CanvasImageElement => element.type === 'image')

describe('createCreativeVariants', () => {
    it('creates one valid document per requested format with the preset size', () => {
        const variants = createCreativeVariants({ presets, sourceImage: photo, baseDocument: base })
        expect(variants.map((variant) => variant.presetId)).toEqual(presets.map((preset) => preset.id))
        for (const [index, variant] of variants.entries()) {
            expect(variant.document).toMatchObject({ width: presets[index].width, height: presets[index].height })
            expect(variant.name).toBe(presets[index].name)
            expect(parseCanvasDocument(variant.document)).not.toBeNull()
        }
    })

    it('puts the source image in place of the main photo and keeps the text', () => {
        const [story] = createCreativeVariants({
            presets: [getCanvasPreset('instagram-story')!],
            sourceImage: photo,
            baseDocument: base,
        })
        const [image] = imagesOf(story.document)
        expect(image).toMatchObject({ src: photo.src, x: 0, y: 0, width: 1080, height: 1920 })
        const title = story.document.elements.find((element) => element.type === 'text') as CanvasTextElement
        expect(title.text).toBe('Autumn drop')
    })

    it('from the photo alone, fits the whole photo on a background colour (nothing cropped)', () => {
        const variants = createCreativeVariants({ presets: CANVAS_PRESETS, sourceImage: photo, backgroundColor: '#123456' })
        const photoAspect = photo.naturalWidth / photo.naturalHeight
        for (const variant of variants) {
            const { width, height } = variant.document
            const [image] = imagesOf(variant.document)
            expect(variant.document.background, variant.presetId).toEqual({ type: 'solid', color: '#123456' })
            // Whole photo at its own proportions, touching the frame on one axis, centred.
            expect(image.width / image.height).toBeCloseTo(photoAspect, 2)
            expect(Math.max(image.width / width, image.height / height)).toBeCloseTo(1, 2)
            expect(image.x + image.width / 2).toBeCloseTo(width / 2, 0)
            expect(image.y + image.height / 2).toBeCloseTo(height / 2, 0)
            expect(image.crop).toBeUndefined()
            expect(parseCanvasDocument(variant.document)).not.toBeNull()
        }
    })

    it('from the photo alone without a colour, uses white', () => {
        const [variant] = createCreativeVariants({ presets: [getCanvasPreset('instagram-story')!], sourceImage: photo })
        expect(variant.document.background).toEqual({ type: 'solid', color: '#ffffff' })
    })

    it('fills a template per format with the source image and the base texts', () => {
        const template = getCanvasTemplate('thumbnail-big-title')!
        const variants = createCreativeVariants({ presets, sourceImage: photo, baseDocument: base, template })
        for (const variant of variants) {
            expect(variant.name).toContain('Big title')
            expect(imagesOf(variant.document)[0].src).toBe(photo.src)
            const texts = variant.document.elements.filter((element) => element.type === 'text')
            expect((texts[0] as CanvasTextElement).text).toBe('Autumn drop')
            expect(parseCanvasDocument(variant.document)).not.toBeNull()
        }
    })

    it('is deterministic without AI', () => {
        const run = () =>
            createCreativeVariants({ presets, sourceImage: photo, baseDocument: base, createId: sequentialIds() })
        expect(run()).toEqual(run())
    })

    it('makes independently editable documents (unique ids, no shared objects)', () => {
        const variants = createCreativeVariants({ presets, sourceImage: photo, baseDocument: base })
        const ids = variants.flatMap((variant) => variant.document.elements.map((element) => element.id))
        expect(new Set(ids).size).toBe(ids.length)

        const [first, second] = variants
        const firstImage = imagesOf(first.document)[0]
        const edited = updateCanvasElement(first.document, firstImage.id, { crop: { focusX: 0.1, focusY: 0.5, zoom: 2 } })
        expect(imagesOf(edited)[0].crop).toBeDefined()
        expect(imagesOf(second.document)[0].crop).toBeUndefined()
        expect(imagesOf(second.document)[0].source).not.toBe(firstImage.source)
        // The base document is untouched.
        expect(base.elements[0]).toMatchObject({ id: 'bg', src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png' })
    })
    it('text overrides replace the base texts in template creatives', () => {
        const template = getCanvasTemplate('banner-bold-overlay')!
        const [variant] = createCreativeVariants({
            presets: [getCanvasPreset('x-post')!],
            sourceImage: photo,
            baseDocument: base,
            template,
            texts: { headline: 'Launch day' },
        })
        const texts = variant.document.elements.filter((element) => element.type === 'text') as CanvasTextElement[]
        expect(texts[0].text).toBe('Launch day')
    })
})
