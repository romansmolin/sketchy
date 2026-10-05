import { MAX_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'

/**
 * Collage presets. A layout preset is pure data: slot rectangles as fractions
 * of the sheet (0..1), the sheet's aspect ratio and the gap. Rendering (page
 * preview and exported image) is derived from it by `computeCollageLayout`,
 * so a new preset is one entry in `COLLAGE_PRESETS`.
 *
 * `ai-blend` is the original AI collage (Gemini merges the photos from a prompt);
 * it has no slots.
 */

/** One image cell, as fractions of the sheet: `x`/`y` top-left, `w`/`h` size. */
export interface CollageSlot {
    x: number
    y: number
    w: number
    h: number
}

export type CollageOrientation = 'square' | 'portrait' | 'landscape'

export interface CollageLayoutPreset {
    kind: 'layout'
    id: string
    name: string
    /** Sheet width / height, e.g. 1 (square), 4/5 (portrait), 3/2 (landscape). */
    aspectRatio: number
    /** Space between and around cells, as a fraction of the sheet's shorter side. */
    gap: number
    slots: CollageSlot[]
}

export interface CollageAiBlendPreset {
    kind: 'ai-blend'
    id: typeof AI_BLEND_PRESET_ID
    name: string
}

export type CollagePreset = CollageLayoutPreset | CollageAiBlendPreset

export const AI_BLEND_PRESET_ID = 'ai-blend'

const GAP = 0.02
const THIRD = 1 / 3

const LAYOUT_PRESETS: CollageLayoutPreset[] = [
    {
        kind: 'layout',
        id: 'split-vertical',
        name: 'Side by side',
        aspectRatio: 3 / 2,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: 0.5, h: 1 },
            { x: 0.5, y: 0, w: 0.5, h: 1 },
        ],
    },
    {
        kind: 'layout',
        id: 'split-horizontal',
        name: 'Stacked',
        aspectRatio: 4 / 5,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: 1, h: 0.5 },
            { x: 0, y: 0.5, w: 1, h: 0.5 },
        ],
    },
    {
        kind: 'layout',
        id: 'feature-left-2',
        name: 'Feature + 2',
        aspectRatio: 3 / 2,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: 2 * THIRD, h: 1 },
            { x: 2 * THIRD, y: 0, w: THIRD, h: 0.5 },
            { x: 2 * THIRD, y: 0.5, w: THIRD, h: 0.5 },
        ],
    },
    {
        kind: 'layout',
        id: 'columns-3',
        name: '3 columns',
        aspectRatio: 3 / 2,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: THIRD, h: 1 },
            { x: THIRD, y: 0, w: THIRD, h: 1 },
            { x: 2 * THIRD, y: 0, w: THIRD, h: 1 },
        ],
    },
    {
        kind: 'layout',
        id: 'grid-2x2',
        name: '2 × 2 grid',
        aspectRatio: 1,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: 0.5, h: 0.5 },
            { x: 0.5, y: 0, w: 0.5, h: 0.5 },
            { x: 0, y: 0.5, w: 0.5, h: 0.5 },
            { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
        ],
    },
    {
        kind: 'layout',
        id: 'feature-top-3',
        name: 'Feature + 3',
        aspectRatio: 4 / 5,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: 1, h: 0.6 },
            { x: 0, y: 0.6, w: THIRD, h: 0.4 },
            { x: THIRD, y: 0.6, w: THIRD, h: 0.4 },
            { x: 2 * THIRD, y: 0.6, w: THIRD, h: 0.4 },
        ],
    },
    {
        kind: 'layout',
        id: 'mosaic-5',
        name: 'Mosaic',
        aspectRatio: 1,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: 0.5, h: 0.6 },
            { x: 0.5, y: 0, w: 0.5, h: 0.4 },
            { x: 0.5, y: 0.4, w: 0.5, h: 0.6 },
            { x: 0, y: 0.6, w: 0.25, h: 0.4 },
            { x: 0.25, y: 0.6, w: 0.25, h: 0.4 },
        ],
    },
    {
        kind: 'layout',
        id: 'grid-3x2',
        name: '3 × 2 grid',
        aspectRatio: 3 / 2,
        gap: GAP,
        slots: [
            { x: 0, y: 0, w: THIRD, h: 0.5 },
            { x: THIRD, y: 0, w: THIRD, h: 0.5 },
            { x: 2 * THIRD, y: 0, w: THIRD, h: 0.5 },
            { x: 0, y: 0.5, w: THIRD, h: 0.5 },
            { x: THIRD, y: 0.5, w: THIRD, h: 0.5 },
            { x: 2 * THIRD, y: 0.5, w: THIRD, h: 0.5 },
        ],
    },
]

const AI_BLEND_PRESET: CollageAiBlendPreset = { kind: 'ai-blend', id: AI_BLEND_PRESET_ID, name: 'AI blend' }

/** Tolerance for fractions built from thirds. */
const EPSILON = 1e-6

const isFraction = (value: number) => Number.isFinite(value) && value >= -EPSILON && value <= 1 + EPSILON

/** Returns why a layout preset is unusable, or null when it is valid. */
export function validateCollagePreset(preset: CollageLayoutPreset): string | null {
    if (!preset.id) return 'missing id'
    if (!Number.isFinite(preset.aspectRatio) || preset.aspectRatio <= 0) return 'invalid aspect ratio'
    if (!Number.isFinite(preset.gap) || preset.gap < 0 || preset.gap >= 0.25) return 'invalid gap'
    if (!Array.isArray(preset.slots) || preset.slots.length === 0) return 'no slots'
    if (preset.slots.length > MAX_COLLAGE_IMAGES) return `more than ${MAX_COLLAGE_IMAGES} slots`
    for (const [index, slot] of preset.slots.entries()) {
        const { x, y, w, h } = slot
        if (![x, y, w, h].every(isFraction)) return `slot ${index} is outside the sheet`
        if (w <= 0 || h <= 0) return `slot ${index} has no size`
        if (x + w > 1 + EPSILON || y + h > 1 + EPSILON) return `slot ${index} is outside the sheet`
    }
    return null
}

/** Drops invalid presets (with a warning) so a bad entry can never break the page. */
export function resolveCollagePresets(presets: readonly CollageLayoutPreset[]): CollageLayoutPreset[] {
    const seen = new Set<string>()
    return presets.filter((preset) => {
        const problem = seen.has(preset.id) ? 'duplicate id' : validateCollagePreset(preset)
        if (problem) {
            console.warn(`[collage] preset "${preset.id}" ignored: ${problem}`)
            return false
        }
        seen.add(preset.id)
        return true
    })
}

export const COLLAGE_LAYOUT_PRESETS: readonly CollageLayoutPreset[] = resolveCollagePresets(LAYOUT_PRESETS)

/** Picker order: layouts first, AI blend last. */
export const COLLAGE_PRESETS: readonly CollagePreset[] = [...COLLAGE_LAYOUT_PRESETS, AI_BLEND_PRESET]

export const DEFAULT_COLLAGE_PRESET_ID = 'grid-2x2'

/** Looks up a preset; unknown or missing ids fall back to the default layout. */
export function getCollagePreset(id: string | null | undefined): CollagePreset {
    const preset = COLLAGE_PRESETS.find((candidate) => candidate.id === id)
    if (preset) return preset
    if (id) console.warn(`[collage] unknown preset "${id}", using the default`)
    return COLLAGE_PRESETS.find((candidate) => candidate.id === DEFAULT_COLLAGE_PRESET_ID) ?? COLLAGE_PRESETS[0]
}

export function slotCount(preset: CollagePreset): number {
    return preset.kind === 'layout' ? preset.slots.length : 0
}

export function presetOrientation(preset: CollageLayoutPreset): CollageOrientation {
    if (Math.abs(preset.aspectRatio - 1) < 0.01) return 'square'
    return preset.aspectRatio > 1 ? 'landscape' : 'portrait'
}
