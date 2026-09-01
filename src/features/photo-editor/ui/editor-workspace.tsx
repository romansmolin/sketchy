'use client'

import { useState } from 'react'
import {
    Download,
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
}: EditorWorkspaceProps) {
    const [view, setView] = useState<'edited' | 'original' | 'compare'>('edited')
    const [zoomIndex, setZoomIndex] = useState(2)

    const completed = versions.filter((v) => v.status === 'completed')
    const isRootActive = activeVersion?.id === rootVersion?.id
    const shownUrl =
        view === 'original' ? rootVersion?.imageUrl : activeVersion?.imageUrl
    const zoom = ZOOM_LEVELS[zoomIndex]

    const versionLabel = (v: VersionDto) => {
        const index = completed.findIndex((x) => x.id === v.id)
        return index <= 0 ? 'Original' : `Edit ${index}`
    }

    return (
        <section className="flex min-w-0 flex-1 flex-col" data-testid="editor-workspace">
            <div className="flex flex-wrap items-center gap-2 border-b border-neutral-800 px-4 py-2">
                <div className="flex rounded-lg border border-neutral-700 p-0.5 text-xs">
                    {(['edited', 'original', 'compare'] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => setView(mode)}
                            disabled={mode !== 'edited' && isRootActive}
                            className={`rounded-md px-3 py-1 capitalize disabled:opacity-40 ${
                                view === mode ? 'bg-neutral-100 text-neutral-900' : ''
                            }`}
                        >
                            {mode === 'compare' ? 'Before / After' : mode}
                        </button>
                    ))}
                </div>

                <div className="ml-auto flex items-center gap-1">
                    <button type="button" aria-label="Zoom out" onClick={() => setZoomIndex((i) => Math.max(0, i - 1))} className="rounded p-1.5 hover:bg-neutral-900"><Minus className="h-4 w-4" /></button>
                    <span className="w-12 text-center text-xs text-neutral-400">{Math.round(zoom * 100)}%</span>
                    <button type="button" aria-label="Zoom in" onClick={() => setZoomIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))} className="rounded p-1.5 hover:bg-neutral-900"><Plus className="h-4 w-4" /></button>
                    <button type="button" aria-label="Reset zoom" onClick={() => setZoomIndex(2)} className="rounded p-1.5 hover:bg-neutral-900"><RotateCcw className="h-4 w-4" /></button>
                    <span className="mx-1 h-5 w-px bg-neutral-800" />
                    <button type="button" aria-label="Undo" onClick={onUndo} disabled={!canUndo} className="rounded p-1.5 hover:bg-neutral-900 disabled:opacity-40" data-testid="editor-undo"><Undo2 className="h-4 w-4" /></button>
                    <button type="button" aria-label="Redo" onClick={onRedo} disabled={!canRedo} className="rounded p-1.5 hover:bg-neutral-900 disabled:opacity-40" data-testid="editor-redo"><Redo2 className="h-4 w-4" /></button>
                    <span className="mx-1 h-5 w-px bg-neutral-800" />
                    <button type="button" onClick={onDownload} className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-white" data-testid="editor-download">
                        <Download className="h-3.5 w-3.5" /> Download
                    </button>
                </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto bg-neutral-900/60 p-6">
                {view === 'compare' && rootVersion?.imageUrl && activeVersion?.imageUrl ? (
                    <div className="max-h-full w-full max-w-3xl overflow-hidden rounded-xl border border-neutral-800">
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
                    <p className="text-sm text-neutral-500">No image yet</p>
                )}
            </div>

            <div className="border-t border-neutral-800 px-4 py-3">
                <div className="flex items-center gap-3 overflow-x-auto" data-testid="editor-filmstrip">
                    {completed.map((version, index) => (
                        <div key={version.id} className="flex shrink-0 items-center gap-3">
                            {index > 0 && <span className="text-neutral-600">→</span>}
                            <button
                                type="button"
                                onClick={() => onSelectVersion(version.id)}
                                className={`w-16 overflow-hidden rounded-lg border-2 text-left ${
                                    version.id === activeVersion?.id
                                        ? 'border-neutral-100'
                                        : 'border-transparent opacity-70 hover:opacity-100'
                                }`}
                                title={version.prompt ?? 'Original upload'}
                            >
                                {version.imageUrl && (
                                    <img src={version.imageUrl} alt="" className="aspect-square w-full object-cover" />
                                )}
                                <span className="block truncate px-1 py-0.5 text-[10px] text-neutral-400">
                                    {versionLabel(version)}
                                </span>
                            </button>
                        </div>
                    ))}
                </div>
                {activeVersion && !isRootActive && (
                    <p className="mt-1 text-[11px] text-neutral-500">
                        Next prompt continues from “{versionLabel(activeVersion)}”.
                    </p>
                )}
            </div>
        </section>
    )
}
