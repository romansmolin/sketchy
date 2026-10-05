/**
 * Canvas transform that draws a `width`×`height` image upright for an EXIF/TIFF orientation
 * (1–8). Pass the result to `ctx.setTransform(...matrix)`, then draw the image at (0, 0).
 */
export function orientationTransform(
    orientation: number,
    width: number,
    height: number
): { width: number; height: number; matrix: [number, number, number, number, number, number] } {
    switch (orientation) {
        case 2:
            return { width, height, matrix: [-1, 0, 0, 1, width, 0] }
        case 3:
            return { width, height, matrix: [-1, 0, 0, -1, width, height] }
        case 4:
            return { width, height, matrix: [1, 0, 0, -1, 0, height] }
        case 5:
            return { width: height, height: width, matrix: [0, 1, 1, 0, 0, 0] }
        case 6:
            return { width: height, height: width, matrix: [0, 1, -1, 0, height, 0] }
        case 7:
            return { width: height, height: width, matrix: [0, -1, -1, 0, height, width] }
        case 8:
            return { width: height, height: width, matrix: [0, -1, 1, 0, 0, width] }
        default:
            return { width, height, matrix: [1, 0, 0, 1, 0, 0] }
    }
}
