import { describe, expect, it } from 'vitest'
import { orientationTransform } from './orientation'

/** Where the transform sends a source point. */
const apply = ([a, b, c, d, e, f]: number[], x: number, y: number) => [a * x + c * y + e, b * x + d * y + f]

describe('orientationTransform', () => {
    it('keeps an upright photo as is', () => {
        expect(orientationTransform(1, 400, 300)).toEqual({ width: 400, height: 300, matrix: [1, 0, 0, 1, 0, 0] })
    })

    it('turns a photo shot in portrait (orientation 6) upright', () => {
        const { width, height, matrix } = orientationTransform(6, 400, 300)
        expect({ width, height }).toEqual({ width: 300, height: 400 })
        // Rotated 90° clockwise: the top-left corner ends up top-right.
        expect(apply(matrix, 0, 0)).toEqual([300, 0])
        expect(apply(matrix, 400, 300)).toEqual([0, 400])
    })

    it('keeps every corner inside the output for all eight orientations', () => {
        for (let orientation = 1; orientation <= 8; orientation++) {
            const { width, height, matrix } = orientationTransform(orientation, 400, 300)
            for (const [x, y] of [[0, 0], [400, 0], [0, 300], [400, 300]]) {
                const [ox, oy] = apply(matrix, x, y)
                expect(ox).toBeGreaterThanOrEqual(0)
                expect(ox).toBeLessThanOrEqual(width)
                expect(oy).toBeGreaterThanOrEqual(0)
                expect(oy).toBeLessThanOrEqual(height)
            }
        }
    })

    it('treats an unknown value as upright', () => {
        expect(orientationTransform(0, 10, 20).matrix).toEqual([1, 0, 0, 1, 0, 0])
    })
})
