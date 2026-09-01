import sharp from 'sharp'
import type { StylePostProcess } from '@/shared/config/generation-styles'

/** Longest edge of the mosaic grid, in blocks. Lower = chunkier. */
const PIXELATE_BLOCKS = 96
/** Retro palette size. */
const PIXELATE_COLORS = 24

/**
 * Turns an image into blocky, limited-palette pixel art: downscale with
 * nearest-neighbour so each block is a hard square, quantise the palette, then
 * scale back up with nearest-neighbour so the blocks stay crisp.
 */
async function pixelate(input: Buffer): Promise<Buffer> {
    const image = sharp(input)
    const meta = await image.metadata()
    const width = meta.width ?? PIXELATE_BLOCKS
    const height = meta.height ?? PIXELATE_BLOCKS

    const longEdge = Math.max(width, height)
    const scale = PIXELATE_BLOCKS / longEdge
    const smallW = Math.max(1, Math.round(width * scale))
    const smallH = Math.max(1, Math.round(height * scale))

    const small = await sharp(input)
        .resize(smallW, smallH, { kernel: 'nearest' })
        .png({ palette: true, colours: PIXELATE_COLORS, dither: 0 })
        .toBuffer()

    return sharp(small)
        .resize(width, height, { kernel: 'nearest' })
        .png()
        .toBuffer()
}

const PROCESSORS: Record<StylePostProcess, (input: Buffer) => Promise<Buffer>> = {
    pixelate,
}

/**
 * Applies a style's deterministic post-processing, if it declares one.
 * Returns the input unchanged when `kind` is undefined.
 */
export async function applyStylePostProcess(
    kind: StylePostProcess | undefined,
    input: Buffer,
): Promise<Buffer> {
    if (!kind) return input
    return PROCESSORS[kind](input)
}
