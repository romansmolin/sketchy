import { describe, expect, it } from 'vitest'
import { summarizeCanvasDocument } from './summarize-canvas-document'
import type { CanvasDocument } from './types'

const source: CanvasDocument = {
    version: 1,
    width: 800,
    height: 800,
    background: { type: 'solid', color: '#ffffff' },
    elements: [
        {
            id: 'img',
            type: 'image',
            x: 0,
            y: 0,
            width: 800,
            height: 400,
            rotation: 0,
            opacity: 1,
            src: 'https://bucket.s3.eu-central-1.amazonaws.com/projects/u/p/v1.png',
            source: { kind: 'project-version', versionId: 'v1' },
            naturalWidth: 1600,
            naturalHeight: 800,
        },
        {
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
        },
    ],
}
const headline = source.elements[1] as Extract<CanvasDocument['elements'][number], { type: 'text' }>

describe('summarizeCanvasDocument', () => {
    it('describes elements without asset URLs', () => {
        const summary = summarizeCanvasDocument(source)
        expect(summary.canvas).toEqual({ width: 800, height: 800 })
        expect(JSON.stringify(summary)).not.toContain('https://')
        expect(summary.elements[0]).toMatchObject({ id: 'img', type: 'image', aspectRatio: 2 })
        expect(summary.elements[1]).toMatchObject({ id: 'title', type: 'text', text: headline.text })
    })
})
