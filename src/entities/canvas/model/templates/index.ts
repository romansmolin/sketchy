export { applyTemplate, pickTemplateLayout, TEMPLATE_REFERENCE_SIDE, templateUsesPrimaryImage } from './apply-template'
export type { ApplyTemplateOptions } from './apply-template'
export { BUILT_IN_TEMPLATES, getCanvasTemplate, getCanvasTemplates } from './built-in-templates'
export { extractTemplateBindings, toImageContent } from './extract-template-bindings'
export { canvasTemplateSchema, parseCanvasTemplate } from './template.schema'
export { findSlotElement, readSlotTexts, reapplyTemplate } from './slots'
export type { ReapplyTemplateOptions } from './slots'
export type {
    CanvasTemplate,
    CanvasTemplateCategory,
    TemplateBinding,
    TemplateBindings,
    TemplateBox,
    TemplateImageLayer,
    TemplateImageRole,
    TemplateLayer,
    TemplateLayout,
    TemplateTextLayer,
    TemplateTextRole,
    TemplateTextStyle,
} from './types'
