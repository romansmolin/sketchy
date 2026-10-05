import type { CanvasDocument, CanvasImageContent, CanvasImageElement, CanvasTextElement } from '../types'
import type { TemplateBindings, TemplateTextRole } from './types'

/** Text roles filled from the existing text, biggest font first. */
const TEXT_ROLES_BY_SIZE: TemplateTextRole[] = ['headline', 'subtitle', 'cta']

const area = (element: CanvasImageElement) => element.width * element.height

export function toImageContent(element: CanvasImageContent): CanvasImageContent {
    return {
        src: element.src,
        source: { ...element.source },
        naturalWidth: element.naturalWidth,
        naturalHeight: element.naturalHeight,
    }
}

/**
 * Reads template content from an existing canvas, so applying a template keeps the user's photo
 * and words. Template-built documents are read through their element slots; other documents
 * fall back to heuristics: the largest image is the primary image (the smallest of several is
 * the logo), and texts ordered by font size (then top to bottom) become headline, subtitle and CTA.
 */
export function extractTemplateBindings(doc: CanvasDocument): TemplateBindings {
    if (doc.elements.some((element) => element.slot)) {
        const slotted: Required<TemplateBindings> = { images: {}, texts: {} }
        for (const element of doc.elements) {
            if (!element.slot) continue
            if (element.type === 'image' && (element.slot === 'primary-image' || element.slot === 'logo')) {
                slotted.images[element.slot] = toImageContent(element)
            } else if (element.type === 'text' && element.slot !== 'primary-image' && element.slot !== 'logo') {
                slotted.texts[element.slot] = element.text
            }
        }
        return slotted
    }
    const images = doc.elements
        .filter((element): element is CanvasImageElement => element.type === 'image')
        .sort((a, b) => area(b) - area(a))
    const texts = doc.elements
        .filter((element): element is CanvasTextElement => element.type === 'text' && element.text.trim() !== '')
        .sort((a, b) => b.fontSize - a.fontSize || a.y - b.y)

    const bindings: Required<TemplateBindings> = { images: {}, texts: {} }
    if (images[0]) bindings.images['primary-image'] = toImageContent(images[0])
    if (images.length > 1) bindings.images.logo = toImageContent(images[images.length - 1])
    TEXT_ROLES_BY_SIZE.forEach((role, index) => {
        if (texts[index]) bindings.texts[role] = texts[index].text
    })
    return bindings
}
