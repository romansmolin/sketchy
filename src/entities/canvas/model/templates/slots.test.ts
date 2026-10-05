import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from '../canvas-document.schema'
import { duplicateCanvasElement, updateCanvasElement } from '../canvas-operations'
import type { CanvasDocument, CanvasImageContent, CanvasImageElement, CanvasTextElement } from '../types'
import { applyTemplate } from './apply-template'
import { getCanvasTemplate } from './built-in-templates'
import { extractTemplateBindings } from './extract-template-bindings'
import { findSlotElement, readSlotTexts, reapplyTemplate } from './slots'

const photo: CanvasImageContent = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version', versionId: 'v1' },
    naturalWidth: 2000,
    naturalHeight: 1500,
}
const meme = getCanvasTemplate('meme-classic')!
const caption = getCanvasTemplate('meme-caption')!
const square = { width: 1080, height: 1080 }

const memeDoc = () =>
    applyTemplate(meme, square, {
        images: { 'primary-image': photo },
        texts: { 'top-text': 'Top!', 'bottom-text': 'Bottom!' },
    })

describe('template slots', () => {
    it('applyTemplate marks bound elements and the document', () => {
        const doc = memeDoc()
        expect(doc.templateId).toBe('meme-classic')
        expect(doc.elements.map((element) => element.slot)).toEqual(['primary-image', 'top-text', 'bottom-text'])
        expect(parseCanvasDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
    })

    it('finds slot elements and reads slot texts', () => {
        const doc = memeDoc()
        expect(findSlotElement(doc, 'top-text')?.type).toBe('text')
        expect(readSlotTexts(doc)).toEqual({ 'top-text': 'Top!', 'bottom-text': 'Bottom!' })
    })

    it('reapplyTemplate keeps texts and the photo crop when switching template', () => {
        const doc = memeDoc()
        const photoEl = findSlotElement(doc, 'primary-image') as CanvasImageElement
        const cropped = updateCanvasElement(doc, photoEl.id, { crop: { focusX: 0.3, focusY: 0.5, zoom: 2 } })

        const switched = reapplyTemplate(cropped, caption)
        expect(switched.templateId).toBe('meme-caption')
        // Caption band shows only top text; it keeps the user's words.
        expect((findSlotElement(switched, 'top-text') as CanvasTextElement).text).toBe('Top!')
        expect((findSlotElement(switched, 'primary-image') as CanvasImageElement).crop).toEqual({
            focusX: 0.3,
            focusY: 0.5,
            zoom: 2,
        })
    })

    it('reapplyTemplate changes size and applies text overrides', () => {
        const resized = reapplyTemplate(memeDoc(), meme, { width: 1080, height: 1350 }, { texts: { 'bottom-text': 'New' } })
        expect(resized).toMatchObject({ width: 1080, height: 1350 })
        expect(readSlotTexts(resized)).toEqual({ 'top-text': 'Top!', 'bottom-text': 'New' })
    })

    it('extractTemplateBindings prefers slots over heuristics', () => {
        const doc = memeDoc()
        // Bottom text is made bigger than top text; slots still decide the roles.
        const bottom = findSlotElement(doc, 'bottom-text')!
        const bigger = updateCanvasElement(doc, bottom.id, { fontSize: 300 })
        expect(extractTemplateBindings(bigger).texts).toEqual({ 'top-text': 'Top!', 'bottom-text': 'Bottom!' })
    })

    it('documents without slots still use the heuristics', () => {
        const legacy: CanvasDocument = { ...memeDoc(), templateId: undefined }
        legacy.elements = legacy.elements.map(({ slot: _slot, ...rest }) => rest as typeof rest)
        delete legacy.templateId
        expect(extractTemplateBindings(legacy).images?.['primary-image']?.src).toBe(photo.src)
        expect(parseCanvasDocument(legacy)).not.toBeNull()
    })

    it('a duplicate is not the slot; patches cannot set slots', () => {
        const doc = memeDoc()
        const top = findSlotElement(doc, 'top-text')!
        const duplicated = duplicateCanvasElement(doc, top.id, 'copy')
        expect(duplicated.elements.find((element) => element.id === 'copy')?.slot).toBeUndefined()
        const patched = updateCanvasElement(doc, top.id, { slot: 'cta' } as never)
        expect(patched).toBe(doc)
    })

    it('rejects unknown slots', () => {
        const doc = memeDoc()
        const bad = { ...doc, elements: [{ ...doc.elements[0], slot: 'nope' }] }
        expect(parseCanvasDocument(bad)).toBeNull()
    })
})
