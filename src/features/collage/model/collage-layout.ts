import type { CollageLayoutPreset } from './collage-presets'

export interface CollageRect {
    x: number
    y: number
    width: number
    height: number
}

export interface CollageLayout {
    width: number
    height: number
    /** Cell rectangles in pixels, same order as `preset.slots`. */
    slots: CollageRect[]
}

const EPSILON = 1e-6

/**
 * Turns a preset into pixel geometry for a sheet `width` px wide. Outer edges
 * get a full gap, shared edges half a gap on each side, so every gap looks the
 * same. Used by both the on-page preview and the exported image.
 */
export function computeCollageLayout(preset: CollageLayoutPreset, width: number): CollageLayout {
    const height = Math.round(width / preset.aspectRatio)
    const gap = preset.gap * Math.min(width, height)
    const inset = (edge: number) => (edge <= EPSILON || edge >= 1 - EPSILON ? gap : gap / 2)

    const slots = preset.slots.map((slot) => {
        const left = slot.x * width + inset(slot.x)
        const top = slot.y * height + inset(slot.y)
        const right = (slot.x + slot.w) * width - inset(slot.x + slot.w)
        const bottom = (slot.y + slot.h) * height - inset(slot.y + slot.h)
        return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
    })

    return { width, height, slots }
}

/**
 * Source rectangle that makes an image cover `target` without distortion,
 * centred (CSS `object-fit: cover`, which the page preview uses).
 */
export function coverCrop(
    image: { width: number; height: number },
    target: { width: number; height: number }
): { sx: number; sy: number; sw: number; sh: number } {
    const scale = Math.max(target.width / image.width, target.height / image.height)
    const sw = target.width / scale
    const sh = target.height / scale
    return { sx: (image.width - sw) / 2, sy: (image.height - sh) / 2, sw, sh }
}
