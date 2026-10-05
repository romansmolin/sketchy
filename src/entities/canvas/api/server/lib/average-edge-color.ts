const FALLBACK_COLOR = '#ffffff'

const toHex = (value: number) => Math.round(value).toString(16).padStart(2, '0')

/**
 * Average colour of the outer ring of pixels (`#rrggbb`), used to fill the space around a photo
 * fitted into a format with other proportions. Transparent pixels are skipped; an all-transparent
 * edge gives white. `pixels` is raw interleaved data with `channels` 3 (RGB) or 4 (RGBA).
 */
export function averageEdgeColor(pixels: Uint8Array, width: number, height: number, channels: number): string {
    let red = 0
    let green = 0
    let blue = 0
    let count = 0

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (x !== 0 && y !== 0 && x !== width - 1 && y !== height - 1) continue
            const offset = (y * width + x) * channels
            if (channels === 4 && pixels[offset + 3] === 0) continue
            red += pixels[offset]
            green += pixels[offset + 1]
            blue += pixels[offset + 2]
            count += 1
        }
    }

    if (count === 0) return FALLBACK_COLOR
    return `#${toHex(red / count)}${toHex(green / count)}${toHex(blue / count)}`
}
