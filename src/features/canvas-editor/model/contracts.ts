import type {
    CanvasDocument,
    CanvasDocumentActions,
    CanvasElementPatch,
    CanvasHistoryControls,
    CanvasImageContent,
    CanvasImageElement,
    CanvasRedesignVariant,
} from '@/entities/canvas'

/**
 * Contracts between the Konva renderer (viewport), the editor chrome
 * (toolbar / inspector) and the page that wires persistence + paid actions.
 */

export type CanvasExportErrorReason = 'tainted' | 'too-large' | 'failed'

export interface CanvasRendererApi {
    /**
     * Renders exactly the artboard to PNG. `pixelRatio` is relative to artboard
     * pixels (1 = doc.width × doc.height). Selection chrome is never included.
     * Rejects with `CanvasExportError` (see ui/export) on failure.
     */
    exportPng(options: { pixelRatio: number }): Promise<Blob>
}

export interface CanvasViewportProps {
    document: CanvasDocument
    selectedId: string | null
    onSelect: (id: string | null) => void
    onChangeElement: (id: string, patch: CanvasElementPatch) => void
    onDeleteElement: (id: string) => void
    /** Measured text height write-back; defaults to `onChangeElement`. Must not record undo history. */
    onSyncTextHeight?: (id: string, height: number) => void
    /** Image whose drag pans the bitmap inside its frame (transient editor state, never persisted). */
    repositioningId?: string | null
    /** Preview mode: no selection, dragging, transformer or keyboard shortcuts. */
    readOnly?: boolean
    /** Space (px) around the artboard; defaults to the editor padding. */
    viewPadding?: number
    /** Maps an image element to the URL actually loaded (e.g. a same-origin proxy). Defaults to `element.src`. */
    resolveImageSrc?: (element: CanvasImageElement) => string
    onRendererReady?: (api: CanvasRendererApi | null) => void
    className?: string
}

export type CanvasSaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export type CanvasPendingAction = 'export-standard' | 'export-hd' | 'remove-background' | null

export interface CanvasRedesignRequest {
    document: CanvasDocument
    /** Low-resolution PNG render of `document` for the AI. */
    preview: Blob
    instruction: string
    /** Idempotency key: new per paid attempt, reused only to retry that attempt. */
    requestId: string
}

/**
 * Result of a redesign request. On failure `message` is null when the page
 * already informed the user (e.g. the buy-credits modal); `retryable` means the
 * outcome is unknown (network) and the same `requestId` may be resent safely.
 */
export type CanvasRedesignOutcome =
    | { ok: true; variants: CanvasRedesignVariant[] }
    | { ok: false; retryable: boolean; message: string | null }

/** A canvas (creative) of the project as the workspace shows it. */
export interface CanvasSetEntry {
    id: string
    name: string
    /** Null when the stored document is invalid (it is replaced when opened). */
    document: CanvasDocument | null
}

/** The project's canvases; edits, undo and export always apply to the active one. */
export interface CanvasSetControls {
    canvases: CanvasSetEntry[]
    activeCanvasId: string | null
    select(canvasId: string): void
    duplicate(): Promise<void>
    remove(canvasId: string): Promise<void>
}

/** A project image the canvas may place (a completed project version). */
export interface CanvasProjectImage {
    versionId: string
    /** Canonical URL stored on image elements. */
    url: string
    /** Same-origin URL for thumbnails. */
    previewUrl: string
}


/** Export + paid actions, implemented by the page (credits, API, download). */
export interface CanvasWorkspaceServices {
    balance: number
    hdExportCost: number
    removeBackgroundCost: number
    redesignCost: number
    redesignVariantCount: number
    /** HD pixel ratio relative to artboard pixels (standard is 1). */
    hdPixelRatio: number
    pending: CanvasPendingAction
    exportStandard(renderer: CanvasRendererApi): Promise<void>
    exportHd(renderer: CanvasRendererApi): Promise<void>
    removeBackground(element: CanvasImageElement): Promise<void>
    generateRedesign(request: CanvasRedesignRequest): Promise<CanvasRedesignOutcome>
    /** Project images, oldest first (Replace image, templates, creative series). */
    projectImages: CanvasProjectImage[]
    /** Measures a project image for placement; null when it cannot be loaded. */
    loadProjectImage(versionId: string): Promise<CanvasImageContent | null>
}

export interface CanvasWorkspaceProps {
    document: CanvasDocument
    actions: CanvasDocumentActions
    history: CanvasHistoryControls
    saveStatus: CanvasSaveStatus
    services: CanvasWorkspaceServices
    /** The project's canvases (creatives); absent for a single standalone document. */
    canvasSet?: CanvasSetControls
    resolveImageSrc?: (element: CanvasImageElement) => string
    className?: string
}
