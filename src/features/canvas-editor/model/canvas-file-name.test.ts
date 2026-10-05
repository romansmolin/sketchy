import { describe, expect, it } from 'vitest'
import { canvasFileName } from './canvas-file-name'

describe('canvasFileName', () => {
    it('slugs the canvas name', () => {
        expect(canvasFileName('Instagram Story / Reel')).toBe('instagram-story-reel.png')
        expect(canvasFileName('Classic meme · X Post', 'hd')).toBe('classic-meme-x-post-hd.png')
    })

    it('falls back to canvas for empty or symbol-only names', () => {
        expect(canvasFileName(null)).toBe('canvas.png')
        expect(canvasFileName('···', 'hd')).toBe('canvas-hd.png')
    })
})
