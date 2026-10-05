import {
    applyTemplate,
    getCanvasPreset,
    getCanvasTemplate,
    type CanvasDocument,
    type CanvasImageContent,
} from '@/entities/canvas'
import type { TemplateToolDefinition } from './social-tools'

/** Shown to the user as-is (toast). */
export class ToolStartError extends Error {}

/** The first document of a tool session: default template, default format, the project photo. */
export function buildToolStartDocument(tool: TemplateToolDefinition, photo: CanvasImageContent): CanvasDocument {
    const template = getCanvasTemplate(tool.defaultTemplateId)
    const preset = getCanvasPreset(tool.presetIds[0])
    if (!template || !preset) throw new ToolStartError(`${tool.title} is not available`)
    return applyTemplate(template, preset, { images: { 'primary-image': photo } })
}
