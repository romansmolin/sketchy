import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from './canvas-document.schema'
import { duplicateCanvasElement, updateCanvasElement } from './canvas-operations'
import { getDisplayText, scaleTextStyle } from './text-style'
import { TEXT_STYLE_PRESETS } from './text-style-presets'
import type { CanvasDocument, CanvasTextElement } from './types'

const legacyText: CanvasTextElement = {
    id: 't1',
    type: 'text',
    x: 10,
    y: 10,
    width: 400,
    height: 60,
    rotation: 0,
    opacity: 1,
    text: 'Hello world',
    fontFamily: 'sans',
    fontSize: 50,
    fontWeight: 700,
    align: 'left',
    fill: '#111111',
    lineHeight: 1.2,
}

const styledText: CanvasTextElement = {
    ...legacyText,
    fontFamily: 'display',
    textTransform: 'uppercase',
    stroke: { color: '#000000', width: 3 },
    shadow: { color: '#222222', blur: 10, offsetX: 2, offsetY: 4, opacity: 0.5 },
    background: { color: '#ffffff', opacity: 0.7, padding: 12, radius: 8 },
}

const doc = (element: CanvasTextElement): CanvasDocument => ({
    version: 1,
    width: 1000,
    height: 1000,
    background: { type: 'transparent' },
    elements: [element],
})

const text = (document: CanvasDocument) => document.elements[0] as CanvasTextElement

describe('text styles', () => {
    it('serialize and parse back unchanged', () => {
        const styled = doc(styledText)
        expect(parseCanvasDocument(JSON.parse(JSON.stringify(styled)))).toEqual(styled)
    })

    it('are optional: text saved before they existed still loads, with no styles', () => {
        const parsed = parseCanvasDocument(JSON.parse(JSON.stringify(doc(legacyText))))
        expect(parsed).toEqual(doc(legacyText))
        expect(getDisplayText(text(parsed!))).toBe('Hello world')
    })

    it('reject invalid values', () => {
        expect(parseCanvasDocument(doc({ ...legacyText, stroke: { color: 'black', width: 2 } }))).toBeNull()
        expect(parseCanvasDocument(doc({ ...legacyText, stroke: { color: '#000000', width: -1 } }))).toBeNull()
    })

    it('patch normalizes nested styles and null removes them', () => {
        const patched = updateCanvasElement(doc(legacyText), 't1', {
            stroke: { color: '#000000', width: 9999 },
            background: { color: '#ffffff', opacity: 3, padding: 4, radius: 2 },
            textTransform: 'uppercase',
        })
        expect(text(patched).stroke).toEqual({ color: '#000000', width: 200 })
        expect(text(patched).background).toEqual({ color: '#ffffff', opacity: 1, padding: 4, radius: 2 })
        expect(getDisplayText(text(patched))).toBe('HELLO WORLD')
        // The stored text keeps its original case.
        expect(text(patched).text).toBe('Hello world')

        const cleared = updateCanvasElement(patched, 't1', { stroke: null, background: null })
        expect('stroke' in text(cleared)).toBe(false)
        expect('background' in text(cleared)).toBe(false)
        // Removing an absent style is a no-op.
        expect(updateCanvasElement(cleared, 't1', { shadow: null })).toBe(cleared)
    })

    it('ignores a partially invalid nested patch', () => {
        const start = doc(styledText)
        expect(updateCanvasElement(start, 't1', { stroke: { color: 'red', width: 2 } })).toBe(start)
    })

    it('duplicates deep-copy nested styles', () => {
        const duplicated = duplicateCanvasElement(doc(styledText), 't1', 't2')
        const [original, copy] = duplicated.elements as CanvasTextElement[]
        expect(copy.stroke).toEqual(original.stroke)
        expect(copy.stroke).not.toBe(original.stroke)
        expect(copy.background).not.toBe(original.background)
    })

    it('scale with the font size', () => {
        const scaled = scaleTextStyle(styledText, 2)
        expect(scaled.stroke!.width).toBe(6)
        expect(scaled.shadow).toMatchObject({ blur: 20, offsetX: 4, offsetY: 8, opacity: 0.5 })
        expect(scaled.background).toMatchObject({ padding: 24, radius: 16, opacity: 0.7 })
        expect(scaleTextStyle(legacyText, 2)).toEqual(legacyText)
    })

    it('presets produce valid documents in one patch', () => {
        for (const preset of TEXT_STYLE_PRESETS) {
            const next = updateCanvasElement(doc(legacyText), 't1', preset.patch(legacyText))
            expect(parseCanvasDocument(next), preset.id).not.toBeNull()
        }
    })
})
