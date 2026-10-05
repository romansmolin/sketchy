'use client'

import { resolveImageCrop, zoomImageCrop, type CanvasElementPatch, type CanvasImageElement } from '@/entities/canvas'
import { RangeField } from '@/features/canvas-editor'
import { cn } from '@/shared/lib/css/utils'
import { withFocus } from '../model/template-tool-actions'

export interface ToolProjectImage {
    versionId: string
    previewUrl: string
}

interface PhotoControlsProps {
    element: CanvasImageElement
    images: ToolProjectImage[]
    replacing: string | null
    onReplace: (versionId: string) => void
    onChange: (patch: CanvasElementPatch) => void
}

const percent = (value: number) => `${Math.round(value * 100)}%`

/** Swap the photo and frame it (zoom and position) without touching the canvas. */
export function PhotoControls({ element, images, replacing, onReplace, onChange }: PhotoControlsProps) {
    const crop = resolveImageCrop(element)
    const currentVersionId = element.source.kind === 'project-version' ? element.source.versionId : null

    return (
        <div className="flex flex-col gap-3">
            {images.length > 1 ? (
                <div className="grid grid-cols-5 gap-1.5" data-testid="social-tool-photos">
                    {images.map((image) => {
                        const current = image.versionId === currentVersionId
                        return (
                            <button
                                key={image.versionId}
                                type="button"
                                aria-label={current ? 'Current photo' : 'Use this photo'}
                                aria-pressed={current}
                                disabled={current || replacing !== null}
                                onClick={() => onReplace(image.versionId)}
                                className={cn(
                                    'aspect-square overflow-hidden rounded-md border border-border bg-muted',
                                    current && 'ring-2 ring-ring',
                                    replacing === image.versionId && 'animate-pulse'
                                )}
                            >
                                <img src={image.previewUrl} alt="" className="size-full object-cover" />
                            </button>
                        )
                    })}
                </div>
            ) : null}
            <RangeField
                label="Zoom"
                value={Math.min(crop.zoom, 5)}
                min={1}
                max={5}
                step={0.05}
                format={(value) => `${value.toFixed(2)}×`}
                onChange={(zoom) => onChange({ crop: zoomImageCrop(element, zoom) })}
                data-testid="social-tool-zoom"
            />
            <RangeField
                label="Horizontal position"
                value={crop.focusX}
                min={0}
                max={1}
                step={0.01}
                format={percent}
                onChange={(value) => onChange({ crop: withFocus(element, 'x', value) })}
            />
            <RangeField
                label="Vertical position"
                value={crop.focusY}
                min={0}
                max={1}
                step={0.01}
                format={percent}
                onChange={(value) => onChange({ crop: withFocus(element, 'y', value) })}
            />
        </div>
    )
}
