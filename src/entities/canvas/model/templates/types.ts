import type { CanvasOrientation } from '../canvas-presets'
import type { CanvasBackground, CanvasImageContent, CanvasImageCrop, CanvasSlot, CanvasTextElement } from '../types'

export type CanvasTemplateCategory = 'banner' | 'thumbnail' | 'meme'

export type TemplateImageRole = Extract<CanvasSlot, 'primary-image' | 'logo'>
export type TemplateTextRole = Exclude<CanvasSlot, TemplateImageRole>

/** Typed placeholder: what content a layer is filled with (never inferred from text labels). */
export type TemplateBinding = { type: 'image'; role: TemplateImageRole } | { type: 'text'; role: TemplateTextRole }

/** A rectangle in fractions (0–1) of the artboard, so one layout fits every size of its orientation. */
export interface TemplateBox {
    x: number
    y: number
    width: number
    height: number
}

export interface TemplateImageLayer {
    kind: 'image'
    binding: Extract<TemplateBinding, { type: 'image' }>
    box: TemplateBox
    /** 'cover' (default) fills the box; 'contain' fits the whole image inside it (logos). */
    fit?: 'cover' | 'contain'
    crop?: CanvasImageCrop
    opacity?: number
    /** Omitted when no image is bound (otherwise the layer is also omitted, but templates mark it). */
    optional?: boolean
}

/**
 * Text style authored for a 1080 px short artboard side; pixel values (font size, outline,
 * shadow, plate) scale with the actual short side.
 */
export type TemplateTextStyle = Pick<
    CanvasTextElement,
    'fontFamily' | 'fontSize' | 'fontWeight' | 'align' | 'fill' | 'lineHeight' | 'textTransform' | 'stroke' | 'shadow' | 'background'
>

export interface TemplateTextLayer {
    kind: 'text'
    binding?: Extract<TemplateBinding, { type: 'text' }>
    /** Area the text sits in; text height is auto-measured, so `anchor` says which edge it keeps. */
    box: TemplateBox
    anchor?: 'top' | 'center' | 'bottom'
    defaultText: string
    style: TemplateTextStyle
    /** Omitted when its binding has no value, instead of showing `defaultText`. */
    optional?: boolean
}

export type TemplateLayer = TemplateImageLayer | TemplateTextLayer

export interface TemplateLayout {
    background: CanvasBackground
    /** Bottom to top (z-order), like `CanvasDocument.elements`. */
    layers: TemplateLayer[]
}

/**
 * Reusable design that produces an ordinary, editable `CanvasDocument` at any size.
 * Plain data (validated by `canvasTemplateSchema`), so templates can later come from the server.
 */
export interface CanvasTemplate {
    id: string
    version: 1
    name: string
    description: string
    category: CanvasTemplateCategory
    /** Preset used when the template is applied without keeping the current format. */
    defaultPresetId: string
    /** Picked by the artboard orientation; missing ones fall back (see `pickTemplateLayout`). */
    layouts: { landscape: TemplateLayout } & Partial<Record<Exclude<CanvasOrientation, 'landscape'>, TemplateLayout>>
}

/** Content that fills a template's placeholders. */
export interface TemplateBindings {
    images?: Partial<Record<TemplateImageRole, CanvasImageContent>>
    texts?: Partial<Record<TemplateTextRole, string>>
}
