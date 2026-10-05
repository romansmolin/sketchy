import {
    clampImageCrop,
    findSlotElement,
    getCanvasTemplate,
    reapplyTemplate,
    resolveImageCrop,
    type CanvasDocument,
    type CanvasImageCrop,
    type CanvasImageElement,
    type CanvasTemplate,
    type TemplateTextRole,
} from '@/entities/canvas'
import type { TemplateToolDefinition } from './social-tools'

/** The document's template when it belongs to this tool, otherwise the tool's default. */
export function currentTemplate(doc: CanvasDocument, tool: TemplateToolDefinition): CanvasTemplate {
    const template = doc.templateId ? getCanvasTemplate(doc.templateId) : undefined
    if (template && template.category === tool.category) return template
    return getCanvasTemplate(tool.defaultTemplateId)!
}

/** True when the document was built from one of this tool's templates. */
export function isToolDocument(doc: CanvasDocument, tool: TemplateToolDefinition): boolean {
    const template = doc.templateId ? getCanvasTemplate(doc.templateId) : undefined
    return template?.category === tool.category && doc.elements.some((element) => element.slot)
}

export type TextChange =
    | { kind: 'patch'; elementId: string; text: string }
    | { kind: 'document'; document: CanvasDocument }

/**
 * A field edit: patch the slot's text when it is on the canvas (typing coalesces into one undo
 * step); otherwise re-lay out the template so the omitted optional layer appears.
 */
export function planTextChange(
    doc: CanvasDocument,
    tool: TemplateToolDefinition,
    slot: TemplateTextRole,
    text: string
): TextChange {
    const element = findSlotElement(doc, slot)
    if (element?.type === 'text') return { kind: 'patch', elementId: element.id, text }
    return { kind: 'document', document: reapplyTemplate(doc, currentTemplate(doc, tool), doc, { texts: { [slot]: text } }) }
}

/** Crop with the focus moved on one axis (0–1), clamped so the photo still covers its frame. */
export function withFocus(element: CanvasImageElement, axis: 'x' | 'y', value: number): CanvasImageCrop {
    const crop = resolveImageCrop(element)
    const next = axis === 'x' ? { ...crop, focusX: value } : { ...crop, focusY: value }
    return clampImageCrop({ width: element.naturalWidth, height: element.naturalHeight }, element, next)
}
