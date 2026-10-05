import { describe, expect, it } from 'vitest'
import { findSlotElement, parseCanvasDocument } from '@/entities/canvas'
import { buildToolStartDocument } from './build-tool-start-document'
import { getSocialTool, isTemplateTool } from './social-tools'

const photo = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version' as const, versionId: 'v1' },
    naturalWidth: 1600,
    naturalHeight: 1200,
}

describe('buildToolStartDocument', () => {
    it('creates the default template at the default format with the photo', () => {
        const meme = getSocialTool('meme')!
        if (!isTemplateTool(meme)) throw new Error('meme is a template tool')
        const doc = buildToolStartDocument(meme, photo)
        expect(doc).toMatchObject({ width: 1080, height: 1080, templateId: 'meme-classic' })
        expect(findSlotElement(doc, 'primary-image')).toMatchObject({ src: photo.src })
        expect(parseCanvasDocument(doc)).not.toBeNull()
    })
})
