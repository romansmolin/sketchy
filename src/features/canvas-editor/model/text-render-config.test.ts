import { describe, expect, it } from 'vitest'
import type { CanvasTextElement } from '@/entities/canvas'
import { getTextRenderConfig } from './text-render-config'

const base: CanvasTextElement = {
    id: 't1',
    type: 'text',
    x: 0,
    y: 0,
    width: 400,
    height: 60,
    rotation: 0,
    opacity: 0.8,
    text: 'One does not simply',
    fontFamily: 'display',
    fontSize: 50,
    fontWeight: 400,
    align: 'center',
    fill: '#ffffff',
    lineHeight: 1.1,
}

describe('getTextRenderConfig', () => {
    it('renders legacy text without effects', () => {
        const { node, plate } = getTextRenderConfig(base)
        expect(node).toMatchObject({
            text: 'One does not simply',
            fill: '#ffffff',
            stroke: undefined,
            strokeWidth: 0,
            shadowEnabled: false,
        })
        expect(plate).toBeNull()
    })

    it('maps case, outline, shadow and plate to Konva attributes', () => {
        const { node, plate } = getTextRenderConfig({
            ...base,
            textTransform: 'uppercase',
            stroke: { color: '#000000', width: 3 },
            shadow: { color: '#111111', blur: 8, offsetX: 1, offsetY: 2, opacity: 0.4 },
            background: { color: '#ff0000', opacity: 0.5, padding: 10, radius: 6 },
        })
        expect(node).toMatchObject({
            text: 'ONE DOES NOT SIMPLY',
            stroke: '#000000',
            // Visible outline width; the inner half is covered by the fill.
            strokeWidth: 6,
            fillAfterStrokeEnabled: true,
            shadowEnabled: true,
            shadowColor: '#111111',
            shadowBlur: 8,
            shadowOffsetX: 1,
            shadowOffsetY: 2,
            shadowOpacity: 0.4,
        })
        expect(plate).toEqual({ offset: 10, extent: 20, cornerRadius: 6, fill: '#ff0000', opacity: 0.4 })
    })

    it('treats a zero-width outline as no outline', () => {
        const { node } = getTextRenderConfig({ ...base, stroke: { color: '#000000', width: 0 } })
        expect(node.stroke).toBeUndefined()
        expect(node.strokeWidth).toBe(0)
    })
})
