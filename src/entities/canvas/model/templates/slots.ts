import type { CanvasDocument, CanvasElement, CanvasImageElement, CanvasSize, CanvasSlot } from '../types'
import { applyTemplate } from './apply-template'
import { extractTemplateBindings } from './extract-template-bindings'
import type { CanvasTemplate, TemplateTextRole } from './types'

export function findSlotElement(doc: CanvasDocument, slot: CanvasSlot): CanvasElement | undefined {
    return doc.elements.find((element) => element.slot === slot)
}

export function readSlotTexts(doc: CanvasDocument): Partial<Record<TemplateTextRole, string>> {
    const texts: Partial<Record<TemplateTextRole, string>> = {}
    for (const element of doc.elements) {
        if (element.type === 'text' && element.slot && element.slot !== 'primary-image' && element.slot !== 'logo') {
            texts[element.slot] = element.text
        }
    }
    return texts
}

export interface ReapplyTemplateOptions {
    /** Replaces the bound texts (e.g. a field the current layout omitted). */
    texts?: Partial<Record<TemplateTextRole, string>>
    createId?: () => string
}

/**
 * Lays the document out again with `template` at `size`, keeping its bound content: slot texts,
 * the photo and its crop. Pure; used for template switches and format changes in the tools.
 */
export function reapplyTemplate(
    doc: CanvasDocument,
    template: CanvasTemplate,
    size: CanvasSize = doc,
    { texts, createId }: ReapplyTemplateOptions = {}
): CanvasDocument {
    const bindings = extractTemplateBindings(doc)
    const next = applyTemplate(
        template,
        { width: size.width, height: size.height },
        { images: bindings.images, texts: { ...bindings.texts, ...texts } },
        { createId }
    )
    const crop = (findSlotElement(doc, 'primary-image') as CanvasImageElement | undefined)?.crop
    if (!crop) return next
    return {
        ...next,
        elements: next.elements.map((element) =>
            element.type === 'image' && element.slot === 'primary-image' ? { ...element, crop: { ...crop } } : element
        ),
    }
}
