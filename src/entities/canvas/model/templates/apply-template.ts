import { CANVAS_MAX_ARTBOARD_SIDE } from '../canvas-document.schema'
import { getCanvasOrientation } from '../canvas-presets'
import { scaleTextStyle } from '../text-style'
import type { CanvasDocument, CanvasElement, CanvasImageElement, CanvasSize, CanvasTextElement } from '../types'
import type {
    CanvasTemplate,
    TemplateBindings,
    TemplateImageLayer,
    TemplateLayout,
    TemplateTextLayer,
    TemplateTextRole,
} from './types'

/** Short artboard side the template text styles are authored for. */
export const TEMPLATE_REFERENCE_SIDE = 1080

/** When a role has no value, these roles are tried in order (e.g. a meme's top text ← headline). */
const TEXT_ROLE_FALLBACKS: Record<TemplateTextRole, TemplateTextRole[]> = {
    headline: ['top-text'],
    subtitle: ['bottom-text'],
    cta: [],
    'top-text': ['headline'],
    'bottom-text': ['subtitle'],
}

/** Average glyph advance as a share of the font size, for the initial text height estimate. */
const GLYPH_WIDTH_RATIO: Record<CanvasTextElement['fontFamily'], number> = {
    sans: 0.55,
    serif: 0.52,
    mono: 0.6,
    display: 0.45,
}

const round2 = (value: number) => Math.round(value * 100) / 100
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export interface ApplyTemplateOptions {
    createId?: () => string
}

export function pickTemplateLayout(template: CanvasTemplate, size: CanvasSize): TemplateLayout {
    const { layouts } = template
    switch (getCanvasOrientation(size)) {
        case 'portrait':
            return layouts.portrait ?? layouts.square ?? layouts.landscape
        case 'square':
            return layouts.square ?? layouts.portrait ?? layouts.landscape
        default:
            return layouts.landscape
    }
}

function resolveText(layer: TemplateTextLayer, texts: TemplateBindings['texts']): string | null {
    const role = layer.binding?.role
    if (!role) return layer.defaultText
    for (const candidate of [role, ...TEXT_ROLE_FALLBACKS[role]]) {
        const value = texts?.[candidate]?.trim()
        if (value) return value
    }
    return layer.optional ? null : layer.defaultText
}

/** Rough wrapped height; the renderer re-measures it right after load. */
function estimateTextHeight(text: string, style: CanvasTextElement, width: number): number {
    const charsPerLine = Math.max(1, Math.floor(width / (style.fontSize * GLYPH_WIDTH_RATIO[style.fontFamily])))
    const lines = text
        .split('\n')
        .reduce((total, paragraph) => total + Math.max(1, Math.ceil(paragraph.length / charsPerLine)), 0)
    return lines * style.fontSize * style.lineHeight
}

function buildText(
    layer: TemplateTextLayer,
    text: string,
    size: CanvasSize,
    scale: number,
    id: string
): CanvasTextElement {
    const { fontSize, ...rest } = layer.style
    const style = scaleTextStyle(rest, scale)
    const width = Math.max(1, round2(layer.box.width * size.width))
    const element: CanvasTextElement = {
        id,
        type: 'text',
        x: round2(layer.box.x * size.width),
        y: 0,
        width,
        height: 1,
        rotation: 0,
        opacity: 1,
        text,
        ...(layer.binding ? { slot: layer.binding.role } : {}),
        ...style,
        fontSize: clamp(round2(fontSize * scale), 1, 1000),
    }
    const height = Math.max(1, round2(estimateTextHeight(text, element, width)))
    const top = layer.box.y * size.height
    const bottom = (layer.box.y + layer.box.height) * size.height
    const y =
        layer.anchor === 'bottom' ? bottom - height : layer.anchor === 'center' ? (top + bottom - height) / 2 : top
    return { ...element, y: round2(y), height }
}

function buildImage(layer: TemplateImageLayer, bindings: TemplateBindings, size: CanvasSize, id: string) {
    const content = bindings.images?.[layer.binding.role]
    if (!content) return null
    let x = layer.box.x * size.width
    let y = layer.box.y * size.height
    let width = layer.box.width * size.width
    let height = layer.box.height * size.height

    if (layer.fit === 'contain') {
        const scale = Math.min(width / content.naturalWidth, height / content.naturalHeight)
        const fittedWidth = content.naturalWidth * scale
        const fittedHeight = content.naturalHeight * scale
        x += (width - fittedWidth) / 2
        y += (height - fittedHeight) / 2
        width = fittedWidth
        height = fittedHeight
    }

    const element: CanvasImageElement = {
        id,
        type: 'image',
        x: round2(x),
        y: round2(y),
        width: Math.max(1, round2(width)),
        height: Math.max(1, round2(height)),
        rotation: 0,
        opacity: layer.opacity ?? 1,
        slot: layer.binding.role,
        src: content.src,
        source: { ...content.source },
        naturalWidth: content.naturalWidth,
        naturalHeight: content.naturalHeight,
    }
    if (layer.crop) element.crop = { ...layer.crop }
    return element
}

/**
 * Builds an ordinary, editable `CanvasDocument` from a template at `size`: placeholders are filled
 * from `bindings`, positions and text styles scale to the artboard. Pure: the template is never
 * mutated and nothing in the result is shared with it or with `bindings`.
 */
export function applyTemplate(
    template: CanvasTemplate,
    size: CanvasSize,
    bindings: TemplateBindings = {},
    { createId = () => crypto.randomUUID() }: ApplyTemplateOptions = {}
): CanvasDocument {
    const artboard = {
        width: clamp(Math.round(size.width), 1, CANVAS_MAX_ARTBOARD_SIDE),
        height: clamp(Math.round(size.height), 1, CANVAS_MAX_ARTBOARD_SIDE),
    }
    const layout = pickTemplateLayout(template, artboard)
    const scale = Math.min(artboard.width, artboard.height) / TEMPLATE_REFERENCE_SIDE

    const elements: CanvasElement[] = []
    for (const layer of layout.layers) {
        if (layer.kind === 'image') {
            const image = buildImage(layer, bindings, artboard, createId())
            if (image) elements.push(image)
            continue
        }
        const text = resolveText(layer, bindings.texts)
        if (text !== null) elements.push(buildText(layer, text, artboard, scale, createId()))
    }

    return {
        version: 1,
        width: artboard.width,
        height: artboard.height,
        background: { ...layout.background },
        elements,
        templateId: template.id,
    }
}

/** True when the template shows a photo, i.e. it needs a primary image to look right. */
export function templateUsesPrimaryImage(template: CanvasTemplate): boolean {
    return Object.values(template.layouts).some((layout) =>
        layout?.layers.some((layer) => layer.kind === 'image' && layer.binding.role === 'primary-image')
    )
}
