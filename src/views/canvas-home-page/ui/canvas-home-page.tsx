'use client'

import { useRouter } from 'next/navigation'
import { ImagePlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { CANVAS_PRESETS, getCanvasPreset } from '@/entities/canvas'
import { SessionsPanel, SessionsToggle, UploadDropzone, type ProjectsPanelOptions } from '@/features/photo-editor'
import { CANVAS_HD_EXPORT_COST_CREDITS } from '@/shared/config/canvas-pricing.config'
import { cn } from '@/shared/lib/css/utils'
import { IMAGE_UPLOAD_HINT } from '@/shared/lib/upload/upload-formats'

/** "Original" keeps the photo's own proportions. */
const ORIGINAL = 'original'
/** Placeholder shape of the empty artboard for "Original" (the photo decides later). */
const ORIGINAL_RATIO = 4 / 3

const DESIGNS_PANEL: ProjectsPanelOptions = {
    title: 'Your designs',
    newLabel: 'New design',
    newHref: '/canvas',
    hrefFor: (projectId) => `/editor/${projectId}/canvas`,
    emptyText: 'No designs yet',
}

/** Size of the format silhouettes in the picker, px (long side). */
const SILHOUETTE = 22

function Silhouette({ ratio, active }: { ratio: number; active: boolean }) {
    const width = ratio >= 1 ? SILHOUETTE : SILHOUETTE * ratio
    const height = ratio >= 1 ? SILHOUETTE / ratio : SILHOUETTE
    return (
        <span className="flex size-6 items-center justify-center" aria-hidden>
            <span
                className={cn('rounded-[3px] border-2', active ? 'border-primary bg-primary/15' : 'border-current')}
                style={{ width, height }}
            />
        </span>
    )
}

/**
 * Canvas home: an empty editor. Pick the format, drop a photo on the artboard, and the editor
 * opens in that format. Past designs stay on the right.
 */
export const CanvasHomePage = () => {
    const router = useRouter()
    const [formatId, setFormatId] = useState<string>(ORIGINAL)
    const openPickerRef = useRef<(() => void) | null>(null)
    // On this page "New design" means: pick the photo for the empty editor.
    const panel: ProjectsPanelOptions = { ...DESIGNS_PANEL, onNewHere: () => openPickerRef.current?.() }
    const preset = getCanvasPreset(formatId)
    const ratio = preset ? preset.width / preset.height : ORIGINAL_RATIO

    const openEditor = (projectId: string) => {
        const query = preset ? `?format=${encodeURIComponent(preset.id)}` : ''
        router.push(`/editor/${projectId}/canvas${query}`)
    }

    const formats = [
        { id: ORIGINAL, label: 'Original', ratio: ORIGINAL_RATIO },
        ...CANVAS_PRESETS.map((item) => ({ id: item.id, label: item.shortName, ratio: item.width / item.height })),
    ]

    return (
        <div className="flex h-svh min-h-0 overflow-hidden md:h-[calc(100svh-1rem)]" data-testid="canvas-home">
            <section className="flex min-h-0 min-w-0 flex-1 flex-col">
                <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
                    <h1 className="text-base font-semibold">New design</h1>
                    <SessionsToggle {...panel} className="ml-auto" />
                </header>
                {/* Formats get their own row, centred over the artboard; it scrolls when it doesn't fit. */}
                <div className="shrink-0 overflow-x-auto border-b border-border px-3 py-2">
                    <div role="radiogroup" aria-label="Format" className="mx-auto flex w-max gap-1">
                        {formats.map((format) => {
                            const active = format.id === formatId
                            return (
                                <button
                                    key={format.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => setFormatId(format.id)}
                                    data-testid={`canvas-format-${format.id}`}
                                    className={cn(
                                        'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                        active
                                            ? 'bg-accent font-medium text-foreground'
                                            : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                                    )}
                                >
                                    <Silhouette ratio={format.ratio} active={active} />
                                    {format.label}
                                </button>
                            )
                        })}
                    </div>
                </div>

                {/* The artboard fills the free space at the chosen proportions (container units keep the ratio). */}
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-muted/50 p-6">
                    <div className="flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
                        <UploadDropzone
                            onUploaded={openEditor}
                            openRef={openPickerRef}
                            className="gap-3 bg-background p-6 shadow-sm"
                            style={{
                                aspectRatio: `${ratio}`,
                                width: `min(100cqw, calc(100cqh * ${ratio}))`,
                            }}
                        >
                            <ImagePlus className="size-8 text-muted-foreground" aria-hidden />
                            <span className="text-base font-medium">Drop a photo to start</span>
                            <span className="rounded-md border border-border px-3 py-1.5 text-sm">Choose photo</span>
                            <span className="text-xs text-muted-foreground">{IMAGE_UPLOAD_HINT}</span>
                        </UploadDropzone>
                    </div>
                    <p className="shrink-0 text-xs text-muted-foreground" data-testid="canvas-home-pricing">
                        Free to create · HD export ⚡ {CANVAS_HD_EXPORT_COST_CREDITS}
                    </p>
                    <p className="shrink-0 text-sm" data-testid="canvas-home-format">
                        <span className="font-medium">{preset ? preset.name : 'Original size'}</span>{' '}
                        <span className="text-muted-foreground tabular-nums">
                            {preset ? `${preset.width} × ${preset.height}` : 'matches your photo'}
                        </span>
                    </p>
                </div>
            </section>
            <SessionsPanel {...panel} />
        </div>
    )
}
