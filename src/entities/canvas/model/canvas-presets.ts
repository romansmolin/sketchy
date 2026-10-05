import type { CanvasSize } from './types'

export type CanvasPresetCategory = 'feed' | 'story' | 'banner' | 'video'

/**
 * A named artboard size. Platforms are data here, never separate canvas types: every preset is
 * just `width`/`height` applied to an ordinary `CanvasDocument`.
 */
export interface CanvasPreset {
    id: string
    name: string
    /** Compact label for format pickers (e.g. "Story"). */
    shortName: string
    platform: string
    category: CanvasPresetCategory
    width: number
    height: number
}

export const CANVAS_PRESETS: readonly CanvasPreset[] = [
    {
        id: 'instagram-post',
        name: 'Instagram Post',
        shortName: 'Square',
        platform: 'Instagram',
        category: 'feed',
        width: 1080,
        height: 1080,
    },
    {
        id: 'instagram-portrait',
        name: 'Instagram Portrait',
        shortName: 'Portrait',
        platform: 'Instagram',
        category: 'feed',
        width: 1080,
        height: 1350,
    },
    {
        id: 'instagram-story',
        name: 'Instagram Story / Reel',
        shortName: 'Story',
        platform: 'Instagram',
        category: 'story',
        width: 1080,
        height: 1920,
    },
    {
        id: 'threads-post',
        name: 'Threads Post',
        shortName: 'Threads',
        platform: 'Threads',
        category: 'feed',
        width: 1080,
        height: 1350,
    },
    {
        id: 'linkedin-post',
        name: 'LinkedIn Post',
        shortName: 'LinkedIn',
        platform: 'LinkedIn',
        category: 'banner',
        width: 1200,
        height: 627,
    },
    { id: 'x-post', name: 'X Post', shortName: 'X', platform: 'X', category: 'banner', width: 1600, height: 900 },
    {
        id: 'youtube-thumbnail',
        name: 'YouTube Thumbnail',
        shortName: 'YouTube',
        platform: 'YouTube',
        category: 'video',
        width: 1280,
        height: 720,
    },
]

export const CANVAS_PRESET_CATEGORY_LABELS: Record<CanvasPresetCategory, string> = {
    feed: 'Feed posts',
    story: 'Stories',
    banner: 'Link posts & banners',
    video: 'Video',
}

export function getCanvasPreset(id: string): CanvasPreset | undefined {
    return CANVAS_PRESETS.find((preset) => preset.id === id)
}

/** First preset with exactly this size (several platforms can share one, e.g. 1080×1350). */
export function findCanvasPresetBySize(size: CanvasSize): CanvasPreset | undefined {
    return CANVAS_PRESETS.find((preset) => preset.width === size.width && preset.height === size.height)
}

export type CanvasOrientation = 'landscape' | 'square' | 'portrait'

/** Sizes within 5% of square count as square. */
export function getCanvasOrientation(size: CanvasSize): CanvasOrientation {
    const ratio = size.width / size.height
    if (ratio > 1.05) return 'landscape'
    if (ratio < 1 / 1.05) return 'portrait'
    return 'square'
}
