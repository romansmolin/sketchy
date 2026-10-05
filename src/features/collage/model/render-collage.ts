'use client'

import { computeCollageLayout, coverCrop } from './collage-layout'
import type { CollageLayoutPreset } from './collage-presets'

/** Long side of the downloaded collage, in px. */
export const COLLAGE_EXPORT_LONG_SIDE = 2048
export const COLLAGE_BACKGROUND = '#ffffff'

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error('Could not load a collage photo'))
        image.src = src
    })
}

/**
 * Draws the collage exactly as laid out by `computeCollageLayout` (same
 * geometry as the page preview) and encodes it. `sources[i]` is the photo
 * URL for slot `i`; `null` slots stay background-coloured.
 */
export async function renderCollage(
    preset: CollageLayoutPreset,
    sources: (string | null)[],
    options: { mimeType?: 'image/jpeg' | 'image/png'; quality?: number } = {}
): Promise<Blob> {
    const width =
        preset.aspectRatio >= 1 ? COLLAGE_EXPORT_LONG_SIDE : Math.round(COLLAGE_EXPORT_LONG_SIDE * preset.aspectRatio)
    const layout = computeCollageLayout(preset, width)

    const canvas = window.document.createElement('canvas')
    canvas.width = layout.width
    canvas.height = layout.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not supported in this browser')

    context.fillStyle = COLLAGE_BACKGROUND
    context.fillRect(0, 0, layout.width, layout.height)
    context.imageSmoothingQuality = 'high'

    const images = await Promise.all(sources.map((src) => (src ? loadImage(src) : Promise.resolve(null))))
    layout.slots.forEach((rect, index) => {
        const image = images[index]
        if (!image) return
        const { sx, sy, sw, sh } = coverCrop({ width: image.naturalWidth, height: image.naturalHeight }, rect)
        context.drawImage(image, sx, sy, sw, sh, rect.x, rect.y, rect.width, rect.height)
    })

    const { mimeType = 'image/jpeg', quality = 0.92 } = options
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the collage'))),
            mimeType,
            quality
        )
    })
}
