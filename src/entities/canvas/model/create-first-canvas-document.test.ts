import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from './canvas-document.schema'
import { createFirstCanvasDocument } from './create-first-canvas-document'
import type { CanvasImageElement } from './types'

const photo = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    versionId: 'v1',
    naturalWidth: 3000,
    naturalHeight: 2000,
}

describe('createFirstCanvasDocument', () => {
    it('without a format, sizes the artboard to the photo', () => {
        const doc = createFirstCanvasDocument(photo, null)
        expect(doc).toMatchObject({ width: 2048, height: 1365 })
    })

    it('with a format, uses the preset size and fills it with the photo', () => {
        const doc = createFirstCanvasDocument(photo, 'instagram-story')
        expect(doc).toMatchObject({ width: 1080, height: 1920 })
        const [image] = doc.elements as CanvasImageElement[]
        // Full-bleed: the photo covers the whole story (cropped, never stretched).
        expect(image).toMatchObject({ x: 0, y: 0, width: 1080, height: 1920 })
        expect(parseCanvasDocument(doc)).not.toBeNull()
    })

    it('ignores an unknown format', () => {
        expect(createFirstCanvasDocument(photo, 'myspace')).toMatchObject({ width: 2048, height: 1365 })
    })
})
