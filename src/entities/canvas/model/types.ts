/**
 * Application-owned canvas model. This is the persisted format; Konva only
 * renders it and must never leak into these types.
 *
 * Geometry is in artboard pixels. `x`/`y` are the top-left corner before
 * rotation (Konva's default origin); `rotation` is degrees clockwise.
 * `elements` order is z-order: last element is drawn on top.
 */

export type CanvasDocumentVersion = 1

export type CanvasBackground =
    | { type: 'transparent' }
    /** `color` is `#rrggbb`. */
    | { type: 'solid'; color: string }

export interface CanvasDocument {
    version: CanvasDocumentVersion
    width: number
    height: number
    background: CanvasBackground
    elements: CanvasElement[]
    /** Template the document was built from (informational). */
    templateId?: string
}

/** Template placeholder an element fills (see `templates/`). Optional; the editor ignores it. */
export type CanvasSlot = 'primary-image' | 'logo' | 'headline' | 'subtitle' | 'cta' | 'top-text' | 'bottom-text'

export interface CanvasElementBase {
    id: string
    x: number
    y: number
    width: number
    height: number
    rotation: number
    /** 0–1 */
    opacity: number
    /** Locked elements can be selected but not moved or transformed. */
    locked?: boolean
    /** Set by templates; tools find their fields through it. Never copied by duplicate. */
    slot?: CanvasSlot
}

export type CanvasImageSource =
    | { kind: 'project-version'; versionId: string }
    | { kind: 'upload'; assetKey: string }

/**
 * How the bitmap fills its frame. The image always covers the frame (no stretching):
 * `zoom` 1 = cover, larger zooms in. `focusX`/`focusY` (0–1, normalized source coords) are the
 * center of the visible region; they are clamped so the visible region stays inside the source.
 * Absent = centered cover (`{ focusX: 0.5, focusY: 0.5, zoom: 1 }`).
 */
export interface CanvasImageCrop {
    focusX: number
    focusY: number
    zoom: number
}

export interface CanvasImageElement extends CanvasElementBase {
    type: 'image'
    /** Canonical https URL of an image that belongs to the project (as stored on the version). */
    src: string
    source: CanvasImageSource
    /** Intrinsic pixel size, used for fit / fill / reset. */
    naturalWidth: number
    naturalHeight: number
    crop?: CanvasImageCrop
}

/** The bitmap an image element shows (without its frame): what "replace image" swaps. */
export type CanvasImageContent = Pick<CanvasImageElement, 'src' | 'source' | 'naturalWidth' | 'naturalHeight'>

/** Semantic font key resolved to a real font at render time — never a CSS family name. */
export type CanvasFontFamily = 'sans' | 'serif' | 'mono' | 'display'
export type CanvasTextAlign = 'left' | 'center' | 'right'
export type CanvasFontWeight = 400 | 700
export type CanvasTextTransform = 'none' | 'uppercase'

/** Outline around the glyphs, drawn under the fill. `width` in artboard px. */
export interface CanvasTextStroke {
    /** `#rrggbb` */
    color: string
    width: number
}

export interface CanvasTextShadow {
    /** `#rrggbb` */
    color: string
    blur: number
    offsetX: number
    offsetY: number
    /** 0–1 */
    opacity: number
}

/** Plate drawn behind the text box, extended by `padding` on every side. */
export interface CanvasTextBackground {
    /** `#rrggbb` */
    color: string
    /** 0–1 */
    opacity: number
    padding: number
    radius: number
}

export interface CanvasTextElement extends CanvasElementBase {
    type: 'text'
    text: string
    fontFamily: CanvasFontFamily
    fontSize: number
    fontWeight: CanvasFontWeight
    align: CanvasTextAlign
    /** `#rrggbb` */
    fill: string
    lineHeight: number
    /** Absent = 'none'. The stored `text` keeps its original case. */
    textTransform?: CanvasTextTransform
    stroke?: CanvasTextStroke
    shadow?: CanvasTextShadow
    background?: CanvasTextBackground
}

export type CanvasElement = CanvasImageElement | CanvasTextElement

export type CanvasElementType = CanvasElement['type']

export interface CanvasSize {
    width: number
    height: number
}

/** Optional object-valued style fields; `null` in a patch removes them. */
type ClearableKeys = 'crop' | 'stroke' | 'shadow' | 'background'

/**
 * Any subset of element fields except identity. Keys not valid for the target element type are ignored.
 * Optional object fields (`crop`, `stroke`, `shadow`, `background`) accept `null` to remove them.
 */
export type CanvasElementPatch = Partial<Omit<CanvasImageElement, 'id' | 'type' | 'slot' | ClearableKeys>> &
    Partial<Omit<CanvasTextElement, 'id' | 'type' | 'slot' | ClearableKeys>> & {
        crop?: CanvasImageCrop | null
        stroke?: CanvasTextStroke | null
        shadow?: CanvasTextShadow | null
        background?: CanvasTextBackground | null
    }

/** Geometry change produced by drag / transform gestures. */
export type CanvasElementGeometryPatch = Partial<
    Pick<CanvasElementBase, 'x' | 'y' | 'width' | 'height' | 'rotation'>
>

export type CanvasReorderDirection = 'forward' | 'backward' | 'front' | 'back'

export type CanvasImageFitMode = 'fit' | 'fill'

export interface AddTextInput extends Partial<Omit<CanvasTextElement, 'id' | 'type'>> {
    id?: string
}

export interface AddImageInput {
    id?: string
    src: string
    versionId: string
    naturalWidth: number
    naturalHeight: number
}

/**
 * Semantic document operations. The UI calls the matching actions directly;
 * future AI Chat turns will emit these as data. Pointer gestures never go
 * through commands. Not an event bus: one pure reducer applies them.
 */
export type CanvasDocumentCommand =
    | { type: 'ADD_TEXT'; input: AddTextInput & { id: string } }
    | { type: 'ADD_IMAGE'; input: AddImageInput & { id: string } }
    | { type: 'UPDATE_ELEMENT'; id: string; patch: CanvasElementPatch }
    | { type: 'DELETE_ELEMENT'; id: string }
    | { type: 'DUPLICATE_ELEMENT'; id: string; newId: string }
    | { type: 'REORDER_ELEMENT'; id: string; direction: CanvasReorderDirection }
    | { type: 'SET_BACKGROUND'; background: CanvasBackground }
    /** Changes the artboard size and re-lays out elements (see `resizeCanvasDocument`). */
    | { type: 'RESIZE_ARTBOARD'; width: number; height: number }

/**
 * Commands with a server side effect (paid, async). They are resolved by the
 * workspace's premium action boundary, which then applies ordinary document
 * commands with the result (e.g. UPDATE_ELEMENT with the new image src).
 */
export type CanvasEffectCommand = { type: 'REMOVE_BACKGROUND'; id: string }

export type CanvasCommand = CanvasDocumentCommand | CanvasEffectCommand

/** Stable action surface returned by `useCanvasDocument`. Add* / duplicate return the new element id. */
export interface CanvasDocumentActions {
    addText(input?: AddTextInput): string
    addImage(input: AddImageInput): string
    updateElement(id: string, patch: CanvasElementPatch): void
    removeElement(id: string): void
    duplicateElement(id: string): string | null
    reorderElement(id: string, direction: CanvasReorderDirection): void
    setBackground(background: CanvasBackground): void
    /** Changes the artboard size (e.g. a social format preset) as one undoable step. */
    resizeArtboard(size: CanvasSize): void
    applyCommand(command: CanvasDocumentCommand): void
    /** Replaces the whole document as one undoable step (e.g. applying an AI redesign). */
    applyDocument(document: CanvasDocument): void
    /** Writes back a text element's measured height without recording an undo step. */
    syncTextHeight(id: string, height: number): void
}

/** Undo/redo over document changes. */
export interface CanvasHistoryControls {
    canUndo: boolean
    canRedo: boolean
    undo(): void
    redo(): void
}
