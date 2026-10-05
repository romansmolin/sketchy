import type { CanvasElementPatch, CanvasTextElement } from './types'

export interface TextStylePreset {
    id: 'plain' | 'meme' | 'thumbnail' | 'caption'
    label: string
    /** One patch (one undo step); pixel sizes follow the element's font size. */
    patch(element: Pick<CanvasTextElement, 'fontSize'>): CanvasElementPatch
}

const round1 = (value: number) => Math.round(value * 10) / 10

/** One-click looks for common social typography, built only from the text element's own styles. */
export const TEXT_STYLE_PRESETS: readonly TextStylePreset[] = [
    {
        id: 'plain',
        label: 'Plain',
        patch: () => ({ textTransform: 'none', stroke: null, shadow: null, background: null }),
    },
    {
        id: 'meme',
        label: 'Meme',
        patch: ({ fontSize }) => ({
            fontFamily: 'display',
            fontWeight: 400,
            textTransform: 'uppercase',
            fill: '#ffffff',
            stroke: { color: '#000000', width: round1(fontSize * 0.06) },
            shadow: null,
            background: null,
        }),
    },
    {
        id: 'thumbnail',
        label: 'Thumbnail',
        patch: ({ fontSize }) => ({
            fontFamily: 'display',
            fontWeight: 400,
            textTransform: 'uppercase',
            fill: '#ffde00',
            stroke: { color: '#000000', width: round1(fontSize * 0.05) },
            shadow: {
                color: '#000000',
                blur: round1(fontSize * 0.15),
                offsetX: 0,
                offsetY: round1(fontSize * 0.05),
                opacity: 0.6,
            },
            background: null,
        }),
    },
    {
        id: 'caption',
        label: 'Caption',
        patch: ({ fontSize }) => ({
            fontFamily: 'sans',
            fontWeight: 700,
            textTransform: 'none',
            fill: '#ffffff',
            stroke: null,
            shadow: null,
            background: {
                color: '#000000',
                opacity: 0.65,
                padding: round1(fontSize * 0.3),
                radius: round1(fontSize * 0.2),
            },
        }),
    },
]
