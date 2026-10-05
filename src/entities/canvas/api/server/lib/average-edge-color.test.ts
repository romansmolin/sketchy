import { describe, expect, it } from 'vitest'
import { averageEdgeColor } from './average-edge-color'

/** width×height RGBA buffer filled by `pixel(x, y)`. */
function image(width: number, height: number, pixel: (x: number, y: number) => number[]) {
    const data = new Uint8Array(width * height * 4)
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4)
    }
    return data
}

describe('averageEdgeColor', () => {
    it('averages only the outer ring of pixels', () => {
        // Red border, blue centre: the centre must not leak into the result.
        const pixels = image(4, 4, (x, y) =>
            x === 0 || y === 0 || x === 3 || y === 3 ? [255, 0, 0, 255] : [0, 0, 255, 255]
        )
        expect(averageEdgeColor(pixels, 4, 4, 4)).toBe('#ff0000')
    })

    it('mixes different edge colours', () => {
        // Left half black, right half white → mid grey.
        const pixels = image(4, 4, (x) => (x < 2 ? [0, 0, 0, 255] : [255, 255, 255, 255]))
        expect(averageEdgeColor(pixels, 4, 4, 4)).toBe('#808080')
    })

    it('ignores transparent pixels and falls back to white when all are transparent', () => {
        const half = image(4, 4, (x) => (x < 2 ? [0, 128, 0, 255] : [255, 0, 0, 0]))
        expect(averageEdgeColor(half, 4, 4, 4)).toBe('#008000')
        const clear = image(2, 2, () => [10, 20, 30, 0])
        expect(averageEdgeColor(clear, 2, 2, 4)).toBe('#ffffff')
    })

    it('works with RGB data without alpha', () => {
        const rgb = new Uint8Array([10, 20, 30, 10, 20, 30, 10, 20, 30, 10, 20, 30])
        expect(averageEdgeColor(rgb, 2, 2, 3)).toBe('#0a141e')
    })
})
