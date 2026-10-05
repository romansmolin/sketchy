'use client'

import { useState } from 'react'
import {
    Download,
    LayoutTemplate,
    Minus,
    Plus,
    Redo2,
    RotateCcw,
    Undo2,
} from 'lucide-react'
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import type { VersionDto } from '../api/client/services/project.service'

type EditorWorkspaceProps = {
    versions: VersionDto[]
    rootVersion: VersionDto | null
    activeVersion: VersionDto | null
    onSelectVersion: (id: string) => void
    onUndo: () => void
    onRedo: () => void
    canUndo: boolean
    canRedo: boolean
    onDownload: () => void
    /** Hands the given completed version to the Canvas workspace (URL-level contract, owned by the page). */
    onOpenInCanvas?: (versionId: string) => void
}

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.5, 2]

export function EditorWorkspace({
    versions,
    rootVersion,
    activeVersion,
    onSelectVersion,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    onDownload,
    onOpenInCanvas,
}: EditorWorkspaceProps) {
    const [view, setView] = useState<'edited' | 'original' | 'compare'>('edited')
    const [zoomIndex, setZoomIndex] = useState(2)

    const completed = versions.filter((v) => v.status === 'completed')
    const isRootActive = activeVersion?.id === rootVersion?.id
    const shownUrl =
        view === 'original' ? rootVersion?.imageUrl : activeVersion?.imageUrl
    const zoom = ZOOM_LEVELS[zoomIndex]
    const canOpenInCanvas = activeVersion?.status === 'completed' && Boolean(activeVersion.imageUrl)

    const versionLabel = (v: VersionDto) => {
        const index = completed.findIndex((x) => x.id === v.id)
        return index <= 0 ? 'Original' : `Edit ${index}`
    }

    return (
        <section
            aria-label="Results"
            className="@container flex min-h-0 min-w-0 flex-1 flex-col"
            data-testid="editor-workspace"
        >
            <div className="flex items-center gap-2 border-b border-border px-3 py-2 @lg:px-4">
                <div className="flex shrink-0 rounded-lg border border-border p-0.5 text-xs">
                    {(['edited', 'original', 'compare'] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => setView(mode)}
                            disabled={mode !== 'edited' && isRootActive}
                            className={`rounded-md px-3 py-1 capitalize disabled:opacity-40 ${
                                view === mode ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                            }`}
                        >
                            {mode === 'compare' ? (
                                <>
                                    <span className="@lg:hidden">Compare</span>
                                    <span className="hidden @lg:inline">Before / After</span>
                                </>
                            ) : (
                                mode
                            )}
                        </button>
                    ))}
                </div>

                <div className="ml-auto flex items-center gap-1">
                    <button type="button" aria-label="Undo" onClick={onUndo} disabled={!canUndo} className="rounded p-1.5 hover:bg-accent disabled:opacity-40" data-testid="editor-undo"><Undo2 className="h-4 w-4" /></button>
                    <button type="button" aria-label="Redo" onClick={onRedo} disabled={!canRedo} className="rounded p-1.5 hover:bg-accent disabled:opacity-40" data-testid="editor-redo"><Redo2 className="h-4 w-4" /></button>
                    <span className="mx-1 h-5 w-px bg-border" />
                    {onOpenInCanvas && (
                        <button
                            type="button"
                            onClick={() => activeVersion && onOpenInCanvas(activeVersion.id)}
                            disabled={!canOpenInCanvas}
                            title="Add this version to the Canvas workspace"
                            aria-label="Open in Canvas"
                            className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap hover:bg-accent disabled:opacity-40 @lg:px-3"
                            data-testid="chat-open-in-canvas"
                        >
                            <LayoutTemplate className="h-3.5 w-3.5" />
                            <span className="hidden @lg:inline">Open in Canvas</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onDownload}
                        aria-label="Download"
                        className="flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-primary-foreground hover:bg-primary/90 @lg:px-3"
                        data-testid="editor-download"
                    >
                        <Download className="h-3.5 w-3.5" />
                        <span className="hidden @lg:inline">Download</span>
                    </button>
                </div>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/50 p-3 @lg:p-6">
                {view === 'compare' && rootVersion?.imageUrl && activeVersion?.imageUrl ? (
                    <div className="max-h-full w-full max-w-3xl overflow-hidden rounded-xl border border-border">
                        <ReactCompareSlider
                            itemOne={<ReactCompareSliderImage src={rootVersion.imageUrl} alt="Original" />}
                            itemTwo={<ReactCompareSliderImage src={activeVersion.imageUrl} alt="Edited" />}
                        />
                    </div>
                ) : shownUrl ? (
                    <img
                        src={shownUrl}
                        alt="Active version"
                        style={{ transform: `scale(${zoom})` }}
                        className="max-h-full max-w-full rounded-xl object-contain transition-transform"
                        data-testid="editor-active-image"
                    />
                ) : (
                    <p className="text-sm text-muted-foreground">No image yet</p>
                )}

                {view !== 'compare' && shownUrl ? (
                    // Floating zoom control, kept off the toolbar so it fits on one row.
                    <div className="absolute right-3 bottom-3 flex items-center gap-0.5 rounded-full border border-border bg-background/90 p-0.5 shadow-sm backdrop-blur">
                        <button type="button" aria-label="Zoom out" onClick={() => setZoomIndex((i) => Math.max(0, i - 1))} className="rounded-full p-1.5 hover:bg-accent"><Minus className="h-3.5 w-3.5" /></button>
                        <button
                            type="button"
                            aria-label="Reset zoom"
                            title="Reset zoom"
                            onClick={() => setZoomIndex(2)}
                            className="flex min-w-11 items-center justify-center gap-0.5 rounded-full px-1.5 py-1 text-xs text-muted-foreground tabular-nums hover:bg-accent hover:text-foreground"
                        >
                            {zoomIndex === 2 ? null : <RotateCcw className="h-3 w-3" />}
                            {Math.round(zoom * 100)}%
                        </button>
                        <button type="button" aria-label="Zoom in" onClick={() => setZoomIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))} className="rounded-full p-1.5 hover:bg-accent"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                ) : null}
            </div>

            <div className="border-t border-border px-3 py-2 @lg:px-4 @lg:py-3">
                <div className="flex items-center gap-3 overflow-x-auto" data-testid="editor-filmstrip">
                    {completed.map((version, index) => (
                        <div key={version.id} className="flex shrink-0 items-center gap-3">
                            {index > 0 && <span className="text-muted-foreground">→</span>}
                            <button
                                type="button"
                                onClick={() => onSelectVersion(version.id)}
                                className={`w-16 overflow-hidden rounded-lg border-2 text-left ${
                                    version.id === activeVersion?.id
                                        ? 'border-primary'
                                        : 'border-transparent opacity-70 hover:opacity-100'
                                }`}
                                title={version.prompt ?? 'Original upload'}
                            >
                                {version.imageUrl && (
                                    <img src={version.imageUrl} alt="" className="aspect-square w-full object-cover" />
                                )}
                                <span className="block truncate px-1 py-0.5 text-[10px] text-muted-foreground">
                                    {versionLabel(version)}
                                </span>
                            </button>
                        </div>
                    ))}
                </div>
                {activeVersion && !isRootActive && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                        Next prompt continues from “{versionLabel(activeVersion)}”.
                    </p>
                )}
            </div>
        </section>
    )
}
