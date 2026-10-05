import type { CanvasTemplate, TemplateImageLayer, TemplateTextLayer, TemplateTextStyle } from './types'

// Values are authored for a 1080 px short side (see TEMPLATE_REFERENCE_SIDE) and boxes are
// fractions of the artboard, so each layout works for every size of its orientation.

const fullBleedPhoto: TemplateImageLayer = {
    kind: 'image',
    binding: { type: 'image', role: 'primary-image' },
    box: { x: 0, y: 0, width: 1, height: 1 },
}

const photoIn = (box: TemplateImageLayer['box']): TemplateImageLayer => ({ ...fullBleedPhoto, box })

const text = (
    role: NonNullable<TemplateTextLayer['binding']>['role'],
    defaultText: string,
    box: TemplateTextLayer['box'],
    style: TemplateTextStyle,
    extra: Pick<TemplateTextLayer, 'anchor' | 'optional'> = {}
): TemplateTextLayer => ({ kind: 'text', binding: { type: 'text', role }, defaultText, box, style, ...extra })

// Banner: Bold overlay ---------------------------------------------------------------------------

const overlayHeadline: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 76,
    fontWeight: 700,
    align: 'left',
    fill: '#ffffff',
    lineHeight: 1.1,
    background: { color: '#000000', opacity: 0.6, padding: 20, radius: 12 },
}
const overlaySubtitle: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 34,
    fontWeight: 400,
    align: 'left',
    fill: '#ffffff',
    lineHeight: 1.3,
    shadow: { color: '#000000', blur: 12, offsetX: 0, offsetY: 2, opacity: 0.6 },
}
const overlayCta: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 32,
    fontWeight: 700,
    align: 'center',
    fill: '#111111',
    lineHeight: 1.2,
    background: { color: '#ffde00', opacity: 1, padding: 18, radius: 40 },
}

const boldOverlay: CanvasTemplate = {
    id: 'banner-bold-overlay',
    version: 1,
    name: 'Bold overlay',
    description: 'Full-bleed photo with a headline on a dark plate and a call to action.',
    category: 'banner',
    defaultPresetId: 'linkedin-post',
    layouts: {
        landscape: {
            background: { type: 'solid', color: '#111111' },
            layers: [
                fullBleedPhoto,
                text('headline', 'Your headline here', { x: 0.06, y: 0.2, width: 0.6, height: 0.44 }, overlayHeadline, {
                    anchor: 'bottom',
                }),
                text('subtitle', 'A short supporting line', { x: 0.06, y: 0.7, width: 0.56, height: 0.14 }, overlaySubtitle, {
                    optional: true,
                }),
                text('cta', 'Learn more', { x: 0.72, y: 0.76, width: 0.22, height: 0.12 }, overlayCta, { anchor: 'center' }),
            ],
        },
        portrait: {
            background: { type: 'solid', color: '#111111' },
            layers: [
                fullBleedPhoto,
                text('headline', 'Your headline here', { x: 0.08, y: 0.45, width: 0.84, height: 0.25 }, overlayHeadline, {
                    anchor: 'bottom',
                }),
                text('subtitle', 'A short supporting line', { x: 0.08, y: 0.73, width: 0.84, height: 0.1 }, overlaySubtitle, {
                    optional: true,
                }),
                text('cta', 'Learn more', { x: 0.28, y: 0.86, width: 0.44, height: 0.08 }, overlayCta, { anchor: 'center' }),
            ],
        },
    },
}

// Banner: Split ----------------------------------------------------------------------------------

const splitHeadline: TemplateTextStyle = {
    fontFamily: 'serif',
    fontSize: 68,
    fontWeight: 700,
    align: 'left',
    fill: '#1a1a1a',
    lineHeight: 1.1,
}
const splitSubtitle: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 32,
    fontWeight: 400,
    align: 'left',
    fill: '#4a4a4a',
    lineHeight: 1.35,
}
const splitCta: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 30,
    fontWeight: 700,
    align: 'center',
    fill: '#ffffff',
    lineHeight: 1.2,
    background: { color: '#1a1a1a', opacity: 1, padding: 16, radius: 8 },
}

const split: CanvasTemplate = {
    id: 'banner-split',
    version: 1,
    name: 'Split',
    description: 'Photo on one side, editorial headline and call to action on the other.',
    category: 'banner',
    defaultPresetId: 'x-post',
    layouts: {
        landscape: {
            background: { type: 'solid', color: '#f5f1ea' },
            layers: [
                photoIn({ x: 0, y: 0, width: 0.5, height: 1 }),
                text('headline', 'Your headline here', { x: 0.55, y: 0.12, width: 0.4, height: 0.42 }, splitHeadline, {
                    anchor: 'bottom',
                }),
                text('subtitle', 'A short supporting line', { x: 0.55, y: 0.58, width: 0.4, height: 0.16 }, splitSubtitle, {
                    optional: true,
                }),
                text('cta', 'Learn more', { x: 0.55, y: 0.8, width: 0.22, height: 0.1 }, splitCta, { anchor: 'center' }),
            ],
        },
        portrait: {
            background: { type: 'solid', color: '#f5f1ea' },
            layers: [
                photoIn({ x: 0, y: 0, width: 1, height: 0.56 }),
                text('headline', 'Your headline here', { x: 0.08, y: 0.6, width: 0.84, height: 0.16 }, splitHeadline),
                text('subtitle', 'A short supporting line', { x: 0.08, y: 0.77, width: 0.84, height: 0.08 }, splitSubtitle, {
                    optional: true,
                }),
                text('cta', 'Learn more', { x: 0.08, y: 0.88, width: 0.4, height: 0.07 }, splitCta, { anchor: 'center' }),
            ],
        },
        square: {
            background: { type: 'solid', color: '#f5f1ea' },
            layers: [
                photoIn({ x: 0, y: 0, width: 1, height: 0.5 }),
                text('headline', 'Your headline here', { x: 0.07, y: 0.55, width: 0.86, height: 0.18 }, splitHeadline),
                text('subtitle', 'A short supporting line', { x: 0.07, y: 0.74, width: 0.86, height: 0.1 }, splitSubtitle, {
                    optional: true,
                }),
                text('cta', 'Learn more', { x: 0.07, y: 0.86, width: 0.36, height: 0.09 }, splitCta, { anchor: 'center' }),
            ],
        },
    },
}

// Thumbnail: Big title ---------------------------------------------------------------------------

const bigTitle: TemplateTextStyle = {
    fontFamily: 'display',
    fontSize: 150,
    fontWeight: 400,
    align: 'left',
    fill: '#ffde00',
    lineHeight: 0.95,
    textTransform: 'uppercase',
    stroke: { color: '#000000', width: 7 },
    shadow: { color: '#000000', blur: 24, offsetX: 0, offsetY: 8, opacity: 0.6 },
}

const bigTitleTemplate: CanvasTemplate = {
    id: 'thumbnail-big-title',
    version: 1,
    name: 'Big title',
    description: 'Huge outlined title over the photo — built to be read at a glance.',
    category: 'thumbnail',
    defaultPresetId: 'youtube-thumbnail',
    layouts: {
        landscape: {
            background: { type: 'solid', color: '#000000' },
            layers: [
                fullBleedPhoto,
                text('headline', 'You won’t believe this', { x: 0.05, y: 0.08, width: 0.58, height: 0.84 }, bigTitle, {
                    anchor: 'top',
                }),
            ],
        },
        portrait: {
            background: { type: 'solid', color: '#000000' },
            layers: [
                fullBleedPhoto,
                text(
                    'headline',
                    'You won’t believe this',
                    { x: 0.06, y: 0.55, width: 0.88, height: 0.38 },
                    { ...bigTitle, align: 'center' },
                    { anchor: 'center' }
                ),
            ],
        },
    },
}

// Thumbnail: Label -------------------------------------------------------------------------------

const labelTitle: TemplateTextStyle = {
    fontFamily: 'display',
    fontSize: 112,
    fontWeight: 400,
    align: 'left',
    fill: '#ffffff',
    lineHeight: 1,
    textTransform: 'uppercase',
    background: { color: '#e11d48', opacity: 1, padding: 22, radius: 14 },
}
const labelTag: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 36,
    fontWeight: 700,
    align: 'left',
    fill: '#111111',
    lineHeight: 1.2,
    textTransform: 'uppercase',
    background: { color: '#ffffff', opacity: 1, padding: 14, radius: 10 },
}

const labelTemplate: CanvasTemplate = {
    id: 'thumbnail-label',
    version: 1,
    name: 'Label',
    description: 'Photo with a bold colored title label and a small tag.',
    category: 'thumbnail',
    defaultPresetId: 'youtube-thumbnail',
    layouts: {
        landscape: {
            background: { type: 'solid', color: '#000000' },
            layers: [
                fullBleedPhoto,
                text('subtitle', 'New', { x: 0.05, y: 0.08, width: 0.4, height: 0.12 }, labelTag, { optional: true }),
                text('headline', 'Big news', { x: 0.05, y: 0.5, width: 0.62, height: 0.42 }, labelTitle, {
                    anchor: 'bottom',
                }),
            ],
        },
        portrait: {
            background: { type: 'solid', color: '#000000' },
            layers: [
                fullBleedPhoto,
                text('subtitle', 'New', { x: 0.07, y: 0.06, width: 0.6, height: 0.06 }, labelTag, { optional: true }),
                text('headline', 'Big news', { x: 0.07, y: 0.6, width: 0.86, height: 0.32 }, labelTitle, {
                    anchor: 'bottom',
                }),
            ],
        },
    },
}

// Meme: Classic ----------------------------------------------------------------------------------

const memeText: TemplateTextStyle = {
    fontFamily: 'display',
    fontSize: 104,
    fontWeight: 400,
    align: 'center',
    fill: '#ffffff',
    lineHeight: 1.05,
    textTransform: 'uppercase',
    stroke: { color: '#000000', width: 6 },
}

const classicMeme: CanvasTemplate = {
    id: 'meme-classic',
    version: 1,
    name: 'Classic meme',
    description: 'Top and bottom caption in outlined capitals.',
    category: 'meme',
    defaultPresetId: 'instagram-post',
    layouts: {
        landscape: {
            background: { type: 'solid', color: '#000000' },
            layers: [
                fullBleedPhoto,
                text('top-text', 'Top text', { x: 0.04, y: 0.03, width: 0.92, height: 0.3 }, memeText, { anchor: 'top' }),
                text('bottom-text', 'Bottom text', { x: 0.04, y: 0.67, width: 0.92, height: 0.3 }, memeText, {
                    anchor: 'bottom',
                }),
            ],
        },
    },
}

// Meme: Caption band -----------------------------------------------------------------------------

const captionText: TemplateTextStyle = {
    fontFamily: 'sans',
    fontSize: 58,
    fontWeight: 700,
    align: 'center',
    fill: '#000000',
    lineHeight: 1.2,
}

const captionMeme: CanvasTemplate = {
    id: 'meme-caption',
    version: 1,
    name: 'Caption band',
    description: 'A white caption band above the photo.',
    category: 'meme',
    defaultPresetId: 'instagram-post',
    layouts: {
        landscape: {
            background: { type: 'solid', color: '#ffffff' },
            layers: [
                photoIn({ x: 0, y: 0.26, width: 1, height: 0.74 }),
                text('top-text', 'When the caption hits', { x: 0.05, y: 0.02, width: 0.9, height: 0.22 }, captionText, {
                    anchor: 'center',
                }),
            ],
        },
        portrait: {
            background: { type: 'solid', color: '#ffffff' },
            layers: [
                photoIn({ x: 0, y: 0.2, width: 1, height: 0.8 }),
                text('top-text', 'When the caption hits', { x: 0.05, y: 0.02, width: 0.9, height: 0.16 }, captionText, {
                    anchor: 'center',
                }),
            ],
        },
    },
}

export const BUILT_IN_TEMPLATES: readonly CanvasTemplate[] = [
    boldOverlay,
    split,
    bigTitleTemplate,
    labelTemplate,
    classicMeme,
    captionMeme,
]

/** The template catalog. Built-in for now; a server source can be merged in here later. */
export function getCanvasTemplates(): readonly CanvasTemplate[] {
    return BUILT_IN_TEMPLATES
}

export function getCanvasTemplate(id: string): CanvasTemplate | undefined {
    return getCanvasTemplates().find((template) => template.id === id)
}
