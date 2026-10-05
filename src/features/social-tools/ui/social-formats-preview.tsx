'use client'

import Link from 'next/link'
import { Download, Loader2, SquarePen } from 'lucide-react'
import { CANVAS_PRESETS, type CanvasImageElement } from '@/entities/canvas'
import { RedesignDocumentPreview, type CanvasRendererApi } from '@/features/canvas-editor'
import { Button } from '@/shared/ui/button'
import type { SocialFormatsState } from '../model/use-social-formats'

/** Height of the format placeholders in the empty state, px. */
const PLACEHOLDER_HEIGHT = 140
/** Preview area of a result tile, px; formats are fitted inside it. */
const RESULT_PREVIEW_HEIGHT = 200

interface SocialFormatsPreviewProps {
    state: SocialFormatsState
    projectId: string
    exportPending: boolean
    resolveImageSrc: (element: CanvasImageElement) => string
    exportPng: (renderer: CanvasRendererApi, name: string) => void
}

export function SocialFormatsPreview({ state, projectId, exportPending, resolveImageSrc, exportPng }: SocialFormatsPreviewProps) {
    if (state.phase.name === 'results') {
        const { canvases } = state.phase
        return (
            <div className="flex flex-col gap-3 p-4">
                <p className="text-sm font-medium" data-testid="social-formats-ready">
                    {canvases.length} creative{canvases.length === 1 ? '' : 's'} ready
                </p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(13.75rem,1fr))] gap-3">
                    {canvases.map((canvas) => {
                        const renderer = state.renderers[canvas.id]
                        return (
                            <div
                                key={canvas.id}
                                className="flex flex-col overflow-hidden rounded-lg border border-border bg-background"
                                data-testid="social-formats-result"
                            >
                                {/* Fixed-height stage: every format is fitted whole, so tiles line up in rows. */}
                                <div className="relative bg-muted" style={{ height: RESULT_PREVIEW_HEIGHT }}>
                                    {canvas.document ? (
                                        <RedesignDocumentPreview
                                            document={canvas.document}
                                            resolveImageSrc={resolveImageSrc}
                                            padding={12}
                                            onRendererReady={state.rendererCallback(canvas.id)}
                                            className="absolute inset-0"
                                        />
                                    ) : null}
                                </div>
                                <div className="flex min-w-0 items-baseline justify-between gap-2 px-3 pt-2">
                                    <span className="truncate text-sm font-medium">{canvas.name}</span>
                                    {canvas.document ? (
                                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                            {canvas.document.width} × {canvas.document.height}
                                        </span>
                                    ) : null}
                                </div>
                                <div className="grid grid-cols-2 gap-2 p-3">
                                    <Button asChild size="sm" variant="outline">
                                        <Link href={`/editor/${projectId}/canvas?canvas=${canvas.id}`}>
                                            <SquarePen />
                                            Edit
                                        </Link>
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!renderer || exportPending}
                                        onClick={() => renderer && exportPng(renderer, canvas.name)}
                                    >
                                        <Download />
                                        PNG
                                    </Button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        )
    }

    const selected = CANVAS_PRESETS.filter((preset) => state.presetIds.includes(preset.id))
    return (
        <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
            {state.phase.name === 'generating' ? (
                <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Creating" />
            ) : null}
            <div className="flex flex-wrap items-end justify-center gap-4">
                {selected.map((preset) => (
                    <div key={preset.id} className="flex flex-col items-center gap-1.5" data-testid="social-formats-placeholder">
                        <div
                            className="rounded-md border-2 border-dashed border-muted-foreground/30 bg-background/60"
                            style={{ height: PLACEHOLDER_HEIGHT, aspectRatio: `${preset.width} / ${preset.height}` }}
                        />
                        <span className="text-xs text-muted-foreground">{preset.name}</span>
                    </div>
                ))}
            </div>
            <p className="text-sm text-muted-foreground">
                {selected.length === 0 ? 'Pick at least one format.' : 'Your creatives will appear here.'}
            </p>
        </div>
    )
}
