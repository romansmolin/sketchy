import { getImageReplacePatch } from './canvas-elements'
import { updateCanvasElement } from './canvas-operations'
import type { CanvasPreset } from './canvas-presets'
import { resizeCanvasDocument } from './resize-canvas-document'
import { applyTemplate } from './templates/apply-template'
import { extractTemplateBindings, toImageContent } from './templates/extract-template-bindings'
import type { CanvasTemplate, TemplateBindings, TemplateTextRole } from './templates/types'
import type { CanvasDocument, CanvasImageContent, CanvasImageElement } from './types'

export interface CreateCreativeVariantsInput {
    presets: readonly CanvasPreset[]
    /** The photo every creative is built around. */
    sourceImage: CanvasImageContent
    /** Optional design; without it the base document (or a plain photo) is adapted per format. */
    template?: CanvasTemplate | null
    /** Existing canvas whose texts (and, without a template, layout) the creatives reuse. */
    baseDocument?: CanvasDocument | null
    /** Texts for the template's slots (override the base document's); ignored without a template. */
    texts?: Partial<Record<TemplateTextRole, string>>
    /** Fill around a photo-only creative (`#rrggbb`); defaults to white. */
    backgroundColor?: string
    createId?: () => string
}

export interface CreativeVariant {
    presetId: string
    name: string
    document: CanvasDocument
}

function largestImage(doc: CanvasDocument): CanvasImageElement | undefined {
    let best: CanvasImageElement | undefined
    for (const element of doc.elements) {
        if (element.type !== 'image') continue
        if (!best || element.width * element.height > best.width * best.height) best = element
    }
    return best
}

/** The base layout with its main photo swapped for the source image (added full-bleed if it had none). */
function withSourceImage(base: CanvasDocument, sourceImage: CanvasImageContent, createId: () => string): CanvasDocument {
    const primary = largestImage(base)
    if (primary) return updateCanvasElement(base, primary.id, getImageReplacePatch(sourceImage))

    const background: CanvasImageElement = {
        id: createId(),
        type: 'image',
        x: 0,
        y: 0,
        width: base.width,
        height: base.height,
        rotation: 0,
        opacity: 1,
        ...toImageContent(sourceImage),
    }
    return { ...base, elements: [background, ...base.elements] }
}

/**
 * Photo-only creative: the whole photo fitted into the format and centred (nothing cropped),
 * the remaining space filled with `backgroundColor`.
 */
function photoOnlyDocument(
    preset: CanvasPreset,
    sourceImage: CanvasImageContent,
    backgroundColor: string,
    createId: () => string
): CanvasDocument {
    const scale = Math.min(preset.width / sourceImage.naturalWidth, preset.height / sourceImage.naturalHeight)
    const width = Math.max(1, Math.round(sourceImage.naturalWidth * scale))
    const height = Math.max(1, Math.round(sourceImage.naturalHeight * scale))
    return {
        version: 1,
        width: preset.width,
        height: preset.height,
        background: { type: 'solid', color: backgroundColor },
        elements: [
            {
                id: createId(),
                type: 'image',
                x: Math.round((preset.width - width) / 2),
                y: Math.round((preset.height - height) / 2),
                width,
                height,
                rotation: 0,
                opacity: 1,
                ...toImageContent(sourceImage),
            },
        ],
    }
}

/** Deep copy with fresh element ids, so no two creatives share ids or objects. */
function withFreshIds(doc: CanvasDocument, createId: () => string): CanvasDocument {
    const copy = structuredClone(doc)
    for (const element of copy.elements) element.id = createId()
    return copy
}

/** Drops blank overrides so they never erase a base text. */
function definedTexts(texts: CreateCreativeVariantsInput['texts']): Partial<Record<TemplateTextRole, string>> {
    return Object.fromEntries(Object.entries(texts ?? {}).filter(([, value]) => value && value.trim() !== ''))
}

/**
 * One source image → one editable creative per preset. Deterministic for a given `createId`
 * (no AI): a template is laid out per format; a base design is re-composed with
 * `resizeCanvasDocument`; a photo alone is fitted whole on a background colour.
 * Every result is an ordinary `CanvasDocument`.
 */
export function createCreativeVariants({
    presets,
    sourceImage,
    template = null,
    baseDocument = null,
    texts,
    backgroundColor = '#ffffff',
    createId = () => crypto.randomUUID(),
}: CreateCreativeVariantsInput): CreativeVariant[] {
    if (template) {
        const bindings: TemplateBindings = baseDocument ? extractTemplateBindings(baseDocument) : {}
        const templateBindings: TemplateBindings = {
            texts: { ...bindings.texts, ...definedTexts(texts) },
            images: { ...bindings.images, 'primary-image': toImageContent(sourceImage) },
        }
        return presets.map((preset) => ({
            presetId: preset.id,
            name: `${template.name} · ${preset.name}`,
            document: applyTemplate(template, preset, templateBindings, { createId }),
        }))
    }

    if (!baseDocument) {
        return presets.map((preset) => ({
            presetId: preset.id,
            name: preset.name,
            document: photoOnlyDocument(preset, sourceImage, backgroundColor, createId),
        }))
    }

    const base = withSourceImage(baseDocument, sourceImage, createId)

    return presets.map((preset) => ({
        presetId: preset.id,
        name: preset.name,
        document: withFreshIds(resizeCanvasDocument(base, preset), createId),
    }))
}
