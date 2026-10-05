'use client'

import { Crop, Eraser, Hand, Maximize, Minimize, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
    getImageFitPatch,
    getImageReplacePatch,
    getImageResetPatch,
    resolveImageCrop,
    zoomImageCrop,
    type CanvasDocument,
    type CanvasDocumentActions,
    type CanvasImageElement,
} from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import type { CanvasWorkspaceServices } from '../../model/contracts'
import { PremiumActionButton } from '../toolbar/premium-action-button'
import { InspectorSection, RangeField } from './inspector-fields'

/** Zoom range offered by the slider (the model allows up to 10×). */
const MAX_UI_ZOOM = 5

interface ImagePanelProps {
    element: CanvasImageElement
    document: CanvasDocument
    actions: CanvasDocumentActions
    services: CanvasWorkspaceServices
    /** Drag pans the bitmap inside the frame (transient editor mode). */
    repositioning: boolean
    onToggleReposition: () => void
    onRemoveBackground: () => void
}

export function ImagePanel({
    element,
    document,
    actions,
    services,
    repositioning,
    onToggleReposition,
    onRemoveBackground,
}: ImagePanelProps) {
    const locked = element.locked ?? false
    const crop = resolveImageCrop(element)
    const [replacing, setReplacing] = useState<string | null>(null)
    const currentVersionId = element.source.kind === 'project-version' ? element.source.versionId : null

    const replace = async (versionId: string) => {
        setReplacing(versionId)
        try {
            const image = await services.loadProjectImage(versionId)
            if (!image) {
                toast.error('Could not load that image')
                return
            }
            actions.updateElement(element.id, getImageReplacePatch(image))
        } finally {
            setReplacing(null)
        }
    }

    return (
        <>
            <InspectorSection title="Image">
                <div className="grid grid-cols-3 gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={locked}
                        title="Whole image inside the artboard"
                        data-testid="canvas-image-fit"
                        onClick={() => actions.updateElement(element.id, getImageFitPatch(element, document, 'fit'))}
                    >
                        <Minimize />
                        Fit
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={locked}
                        title="Cover the whole artboard"
                        data-testid="canvas-image-fill"
                        onClick={() => actions.updateElement(element.id, getImageFitPatch(element, document, 'fill'))}
                    >
                        <Maximize />
                        Fill
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={locked}
                        title="Original proportions, no crop and no rotation"
                        data-testid="canvas-image-reset"
                        onClick={() => actions.updateElement(element.id, getImageResetPatch(element))}
                    >
                        <RotateCcw />
                        Reset
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                    Original {element.naturalWidth} × {element.naturalHeight} px
                </p>

                <PremiumActionButton
                    label="Remove background"
                    hint={locked ? 'Unlock the image first' : 'Remove the background of this image'}
                    icon={<Eraser />}
                    cost={services.removeBackgroundCost}
                    balance={services.balance}
                    pending={services.pending === 'remove-background'}
                    disabled={locked || services.pending !== null}
                    onClick={onRemoveBackground}
                    alwaysShowLabel
                    className="w-full justify-start"
                    data-testid="canvas-image-remove-background"
                />
            </InspectorSection>

            <InspectorSection title="Crop">
                <RangeField
                    label="Zoom"
                    value={Math.min(crop.zoom, MAX_UI_ZOOM)}
                    min={1}
                    max={MAX_UI_ZOOM}
                    step={0.05}
                    format={(value) => `${value.toFixed(2)}×`}
                    disabled={locked}
                    data-testid="canvas-image-zoom"
                    onChange={(zoom) => actions.updateElement(element.id, { crop: zoomImageCrop(element, zoom) })}
                />
                <div className="grid grid-cols-2 gap-2">
                    <Button
                        type="button"
                        variant={repositioning ? 'default' : 'outline'}
                        size="sm"
                        aria-pressed={repositioning}
                        disabled={locked}
                        title="Drag on the canvas to move the image inside its frame"
                        data-testid="canvas-image-reposition"
                        onClick={onToggleReposition}
                    >
                        <Hand />
                        {repositioning ? 'Done' : 'Reposition'}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={locked || !element.crop}
                        data-testid="canvas-image-reset-crop"
                        onClick={() => actions.updateElement(element.id, { crop: null })}
                    >
                        <Crop />
                        Reset crop
                    </Button>
                </div>
            </InspectorSection>

            {services.projectImages.length > 0 ? (
                <InspectorSection title="Replace image">
                    <div className="grid grid-cols-4 gap-1.5" data-testid="canvas-image-replace">
                        {services.projectImages.map((image) => {
                            const current = image.versionId === currentVersionId
                            return (
                                <button
                                    key={image.versionId}
                                    type="button"
                                    aria-label={current ? 'Current image' : 'Use this image'}
                                    aria-pressed={current}
                                    disabled={locked || current || replacing !== null}
                                    className={cn(
                                        'aspect-square overflow-hidden rounded-md border border-border bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default',
                                        current && 'ring-2 ring-ring',
                                        replacing === image.versionId && 'animate-pulse'
                                    )}
                                    onClick={() => void replace(image.versionId)}
                                >
                                    <img src={image.previewUrl} alt="" className="size-full object-cover" />
                                </button>
                            )
                        })}
                    </div>
                </InspectorSection>
            ) : null}
        </>
    )
}
