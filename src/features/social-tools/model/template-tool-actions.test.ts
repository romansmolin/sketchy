import { describe, expect, it } from 'vitest'
import { applyTemplate, findSlotElement, getCanvasTemplate, type CanvasImageElement } from '@/entities/canvas'
import { getSocialTool, type TemplateToolDefinition } from './social-tools'
import { currentTemplate, isToolDocument, planTextChange, withFocus } from './template-tool-actions'

const photo = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version' as const, versionId: 'v1' },
    naturalWidth: 3000,
    naturalHeight: 1000,
}
const banner = getSocialTool('banner') as TemplateToolDefinition
const meme = getSocialTool('meme') as TemplateToolDefinition
const bannerDoc = () =>
    applyTemplate(getCanvasTemplate('banner-bold-overlay')!, { width: 1200, height: 627 }, { images: { 'primary-image': photo } })

describe('template tool actions', () => {
    it('recognises its own documents', () => {
        expect(isToolDocument(bannerDoc(), banner)).toBe(true)
        expect(isToolDocument(bannerDoc(), meme)).toBe(false)
        expect(currentTemplate(bannerDoc(), banner).id).toBe('banner-bold-overlay')
    })

    it('patches a visible slot text in place', () => {
        const doc = bannerDoc()
        const change = planTextChange(doc, banner, 'headline', 'Launch')
        expect(change).toEqual({ kind: 'patch', elementId: findSlotElement(doc, 'headline')!.id, text: 'Launch' })
    })

    it('re-lays out when an omitted optional slot gets text', () => {
        const doc = bannerDoc()
        expect(findSlotElement(doc, 'subtitle')).toBeUndefined()
        const change = planTextChange(doc, banner, 'subtitle', 'Now open')
        expect(change.kind).toBe('document')
        if (change.kind !== 'document') return
        expect(findSlotElement(change.document, 'subtitle')).toMatchObject({ text: 'Now open' })
    })

    it('moves the photo focus on one axis within bounds', () => {
        const image = findSlotElement(bannerDoc(), 'primary-image') as CanvasImageElement
        expect(withFocus(image, 'x', 0).focusX).toBeGreaterThanOrEqual(0)
        expect(withFocus(image, 'x', 1).focusX).toBeLessThanOrEqual(1)
        expect(withFocus(image, 'x', 0.2).focusY).toBeCloseTo(0.5, 6)
    })
})
