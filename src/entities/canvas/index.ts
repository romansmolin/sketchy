// Client-safe public API. Server-only modules (use-cases, repository, DTOs)
// are imported by route handlers and the DI container via their own paths,
// same as the edit-project entity.

export type {
    AddImageInput,
    AddTextInput,
    CanvasBackground,
    CanvasCommand,
    CanvasDocument,
    CanvasDocumentActions,
    CanvasDocumentCommand,
    CanvasDocumentVersion,
    CanvasEffectCommand,
    CanvasElement,
    CanvasElementBase,
    CanvasElementGeometryPatch,
    CanvasElementPatch,
    CanvasElementType,
    CanvasFontFamily,
    CanvasFontWeight,
    CanvasHistoryControls,
    CanvasImageElement,
    CanvasImageContent,
    CanvasImageCrop,
    CanvasImageFitMode,
    CanvasImageSource,
    CanvasReorderDirection,
    CanvasSize,
    CanvasSlot,
    CanvasTextAlign,
    CanvasTextBackground,
    CanvasTextElement,
    CanvasTextShadow,
    CanvasTextStroke,
    CanvasTextTransform,
} from './model/types'

export {
    canvasDocumentSchema,
    parseCanvasDocument,
    CANVAS_MAX_ARTBOARD_SIDE,
    CANVAS_MAX_ELEMENTS,
    CANVAS_MAX_ELEMENT_SIDE,
    CANVAS_MAX_NATURAL_SIDE,
    CANVAS_CROP_MAX_ZOOM,
    CANVAS_TEXT_STYLE_LIMITS,
} from './model/canvas-document.schema'
export {
    CANVAS_PRESET_CATEGORY_LABELS,
    CANVAS_PRESETS,
    findCanvasPresetBySize,
    getCanvasOrientation,
    getCanvasPreset,
} from './model/canvas-presets'
export type { CanvasOrientation, CanvasPreset, CanvasPresetCategory } from './model/canvas-presets'
export {
    calculateImageCrop,
    clampImageCrop,
    DEFAULT_IMAGE_CROP,
    panImageCrop,
    resolveImageCrop,
    zoomImageCrop,
} from './model/image-crop'
export type { ImageCropRect } from './model/image-crop'
export { isBackgroundImage, resizeCanvasDocument } from './model/resize-canvas-document'
export { loadProjectImageContent, measureImage } from './model/measure-image'
export { createCreativeVariants } from './model/create-creative-variants'
export { createFirstCanvasDocument } from './model/create-first-canvas-document'
export type { CreateCreativeVariantsInput, CreativeVariant } from './model/create-creative-variants'
export { getDisplayText, scaleTextStyle } from './model/text-style'
export { TEXT_STYLE_PRESETS } from './model/text-style-presets'
export {
    applyTemplate,
    BUILT_IN_TEMPLATES,
    canvasTemplateSchema,
    extractTemplateBindings,
    getCanvasTemplate,
    getCanvasTemplates,
    parseCanvasTemplate,
    findSlotElement,
    pickTemplateLayout,
    readSlotTexts,
    reapplyTemplate,
    templateUsesPrimaryImage,
    toImageContent,
} from './model/templates'
export type {
    CanvasTemplate,
    CanvasTemplateCategory,
    ReapplyTemplateOptions,
    TemplateBinding,
    TemplateBindings,
    TemplateImageRole,
    TemplateTextRole,
} from './model/templates'
export type { TextStylePreset } from './model/text-style-presets'
export {
    createCanvasDocumentFromImage,
    createEmptyCanvasDocument,
    DEFAULT_CANVAS_BACKGROUND,
    DEFAULT_CANVAS_MAX_SIDE,
    EMPTY_CANVAS_SIZE,
} from './model/create-canvas-document'
export type { CreateCanvasDocumentFromImageInput } from './model/create-canvas-document'
export {
    duplicateCanvasElement,
    findCanvasElement,
    removeCanvasElement,
    reorderCanvasElement,
    setCanvasBackground,
    updateCanvasElement,
} from './model/canvas-operations'
export {
    CANVAS_FONT_FAMILIES,
    createImageElement,
    createTextElement,
    DEFAULT_TEXT_STYLE,
    defaultFontSize,
    getImageFitPatch,
    getImageReplacePatch,
    getImageResetPatch,
} from './model/canvas-elements'
export { applyCanvasCommand } from './model/apply-canvas-command'

export {
    chargeCanvasHdExport,
    createProjectCanvas,
    generateCreativeSeries,
    listProjectCanvases,
    projectVersionImageUrl,
    redesignProjectCanvas,
    removeCanvasImageBackground,
} from './api/client/services/canvas.service'
export type {
    GenerateCreativeSeriesInput,
    ProjectCanvasImageDto,
    ProjectCanvasSummaryDto,
    RedesignProjectCanvasInput,
} from './api/client/services/canvas.service'
export type { CanvasRedesignVariant } from './model/redesign/types'
export { summarizeCanvasDocument } from './model/summarize-canvas-document'
export type { CanvasDocumentSummary, CanvasElementSummary } from './model/summarize-canvas-document'

export { useCanvasDocument } from './model/use-canvas-document'
export type { UseCanvasDocumentResult } from './model/use-canvas-document'
export { useProjectCanvas } from './model/use-project-canvas'
export type {
    ProjectCanvasEntry,
    ProjectCanvasSaveStatus,
    ProjectCanvasStatus,
    UseProjectCanvasOptions,
    UseProjectCanvasResult,
} from './model/use-project-canvas'
