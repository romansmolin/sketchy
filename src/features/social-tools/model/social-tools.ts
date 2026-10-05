import type { CanvasTemplateCategory, TemplateTextRole } from '@/entities/canvas'
import {
    CANVAS_HD_EXPORT_COST_CREDITS,
    CANVAS_SERIES_COST_PER_FORMAT_CREDITS,
} from '@/shared/config/canvas-pricing.config'

export type SocialToolId = 'meme' | 'thumbnail' | 'banner' | 'formats'
export type TemplateToolId = Exclude<SocialToolId, 'formats'>

export interface SocialToolField {
    slot: TemplateTextRole
    label: string
    placeholder: string
    multiline?: boolean
}

/** A tool that edits one template-built canvas through a form. */
export interface TemplateToolDefinition {
    id: TemplateToolId
    title: string
    description: string
    /** Shown under the title: what using the tool costs. */
    pricing: string
    category: CanvasTemplateCategory
    defaultTemplateId: string
    /** Formats the user can pick; the first is the default. */
    presetIds: string[]
    fields: SocialToolField[]
    /** Text slot whose fill colour the form offers. */
    colorSlot?: TemplateTextRole
}

export interface FormatsToolDefinition {
    id: 'formats'
    title: string
    description: string
    /** Shown under the title: what using the tool costs. */
    pricing: string
}

export type SocialToolDefinition = TemplateToolDefinition | FormatsToolDefinition

/** The sidebar's Social tools, in menu order. Screens are generated from these definitions. */
export const SOCIAL_TOOLS: readonly SocialToolDefinition[] = [
    {
        id: 'meme',
        title: 'Meme generator',
        description: 'Add top and bottom captions to a photo.',
        pricing: `Free to create · HD export ⚡ ${CANVAS_HD_EXPORT_COST_CREDITS}`,
        category: 'meme',
        defaultTemplateId: 'meme-classic',
        presetIds: ['instagram-post', 'instagram-portrait'],
        fields: [
            { slot: 'top-text', label: 'Top text', placeholder: 'When the build passes' },
            { slot: 'bottom-text', label: 'Bottom text', placeholder: 'On the first try' },
        ],
    },
    {
        id: 'thumbnail',
        title: 'Thumbnail maker',
        description: 'A bold YouTube thumbnail with a big title.',
        pricing: `Free to create · HD export ⚡ ${CANVAS_HD_EXPORT_COST_CREDITS}`,
        category: 'thumbnail',
        defaultTemplateId: 'thumbnail-big-title',
        presetIds: ['youtube-thumbnail'],
        fields: [
            { slot: 'headline', label: 'Title', placeholder: 'You won’t believe this' },
            { slot: 'subtitle', label: 'Tag', placeholder: 'New' },
        ],
        colorSlot: 'headline',
    },
    {
        id: 'banner',
        title: 'Banner maker',
        description: 'Posts and banners with a headline and a call to action.',
        pricing: `Free to create · HD export ⚡ ${CANVAS_HD_EXPORT_COST_CREDITS}`,
        category: 'banner',
        defaultTemplateId: 'banner-bold-overlay',
        presetIds: ['linkedin-post', 'x-post', 'instagram-post', 'instagram-portrait', 'instagram-story'],
        fields: [
            { slot: 'headline', label: 'Headline', placeholder: 'Your headline here', multiline: true },
            { slot: 'subtitle', label: 'Subtitle', placeholder: 'A short supporting line' },
            { slot: 'cta', label: 'Call to action', placeholder: 'Learn more' },
        ],
    },
    {
        id: 'formats',
        title: 'Social formats',
        description: 'One photo, a creative for every platform format.',
        pricing: `⚡ ${CANVAS_SERIES_COST_PER_FORMAT_CREDITS} per format`,
    },
]

export function getSocialTool(id: string): SocialToolDefinition | undefined {
    return SOCIAL_TOOLS.find((tool) => tool.id === id)
}

export function isTemplateTool(tool: SocialToolDefinition): tool is TemplateToolDefinition {
    return tool.id !== 'formats'
}

export function toolHref(tool: SocialToolId, projectId?: string, canvasId?: string): string {
    if (!projectId) return `/tools/${tool}`
    return canvasId ? `/tools/${tool}/${projectId}?canvas=${canvasId}` : `/tools/${tool}/${projectId}`
}
