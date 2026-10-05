'use client'

import { Copy, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { findCanvasPresetBySize, type CanvasImageElement } from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import type { CanvasSetControls } from '../../model/contracts'
import { artboardAspect, RedesignDocumentPreview } from '../redesign/redesign-document-preview'

const THUMBNAIL_HEIGHT = 56

interface CanvasStripProps {
    canvasSet: CanvasSetControls
    resolveImageSrc?: (element: CanvasImageElement) => string
    className?: string
}

/** Thin row of the project's canvases: switch, duplicate, delete. */
export function CanvasStrip({ canvasSet, resolveImageSrc, className }: CanvasStripProps) {
    const { canvases, activeCanvasId } = canvasSet
    const [confirmingId, setConfirmingId] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)

    const run = async (action: () => Promise<void>, failure: string) => {
        setBusy(true)
        try {
            await action()
        } catch (error) {
            console.error(failure, error)
            toast.error(error instanceof Error && error.message ? error.message : failure)
        } finally {
            setBusy(false)
            setConfirmingId(null)
        }
    }

    return (
        <div
            role="tablist"
            aria-label="Canvases"
            data-testid="canvas-strip"
            className={cn(
                'flex shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-background px-3 py-2',
                className
            )}
        >
            {canvases.map((canvas) => {
                const active = canvas.id === activeCanvasId
                const preset = canvas.document ? findCanvasPresetBySize(canvas.document) : undefined
                const dimensions = canvas.document ? `${canvas.document.width} × ${canvas.document.height}` : 'Invalid'
                // Series canvases are named after their format already; others get it as a hint.
                const size = preset && preset.name !== canvas.name ? `${preset.name} · ${dimensions}` : dimensions
                return (
                    <div key={canvas.id} className="group relative flex shrink-0 items-center">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={active}
                            title={`${canvas.name} · ${size}`}
                            data-testid="canvas-strip-item"
                            data-canvas-id={canvas.id}
                            onClick={() => canvasSet.select(canvas.id)}
                            className={cn(
                                'flex items-center gap-2 rounded-md border p-1 pr-3 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                active ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/60'
                            )}
                        >
                            {canvas.document ? (
                                <RedesignDocumentPreview
                                    document={canvas.document}
                                    resolveImageSrc={resolveImageSrc}
                                    padding={0}
                                    className="rounded-sm bg-muted"
                                    style={{ ...artboardAspect(canvas.document), height: THUMBNAIL_HEIGHT }}
                                />
                            ) : (
                                <span className="rounded-sm bg-muted" style={{ width: THUMBNAIL_HEIGHT, height: THUMBNAIL_HEIGHT }} />
                            )}
                            <span className="flex max-w-36 flex-col">
                                <span className="truncate text-xs font-medium">{canvas.name}</span>
                                <span className="truncate text-[11px] text-muted-foreground">{size}</span>
                            </span>
                        </button>

                        {active ? (
                            <span className="ml-1 flex flex-col gap-0.5">
                                <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    aria-label="Duplicate canvas"
                                    title="Duplicate"
                                    disabled={busy}
                                    data-testid="canvas-strip-duplicate"
                                    onClick={() => void run(canvasSet.duplicate, 'Could not duplicate the canvas')}
                                >
                                    <Copy />
                                </Button>
                                {canvases.length > 1 ? (
                                    <Button
                                        type="button"
                                        size="icon-xs"
                                        variant="ghost"
                                        aria-label="Delete canvas"
                                        title="Delete"
                                        disabled={busy}
                                        className="text-muted-foreground hover:text-destructive"
                                        data-testid="canvas-strip-delete"
                                        onClick={() => setConfirmingId(canvas.id)}
                                    >
                                        <Trash2 />
                                    </Button>
                                ) : null}
                            </span>
                        ) : null}

                        {confirmingId === canvas.id ? (
                            <span className="absolute inset-0 flex items-center justify-center gap-1 rounded-md bg-background/95 p-1 shadow-xs">
                                <span className="text-xs">Delete?</span>
                                <Button type="button" size="xs" variant="outline" onClick={() => setConfirmingId(null)}>
                                    No
                                </Button>
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="destructive"
                                    disabled={busy}
                                    data-testid="canvas-strip-delete-confirm"
                                    onClick={() => void run(() => canvasSet.remove(canvas.id), 'Could not delete the canvas')}
                                >
                                    Yes
                                </Button>
                            </span>
                        ) : null}
                    </div>
                )
            })}
        </div>
    )
}
