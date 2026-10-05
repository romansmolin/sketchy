'use client'

import { ImagePlus, Trash2, Upload, X } from 'lucide-react'
import { computeCollageLayout } from '../model/collage-layout'
import type { CollageLayoutPreset } from '../model/collage-presets'
import { COLLAGE_BACKGROUND } from '../model/render-collage'
import type { CollagePhoto } from '../model/use-collage'

/** Layout units for the on-page sheet; positions are rendered in %. */
const PREVIEW_UNITS = 1000

interface CollageLayoutPreviewProps {
    preset: CollageLayoutPreset
    slots: (CollagePhoto | null)[]
    tray: CollagePhoto[]
    emptySlotCount: number
    canAddPhotos: boolean
    onAddToSlot: (slotIndex: number) => void
    onUnplaceSlot: (slotIndex: number) => void
    onPlacePhoto: (id: string) => void
    onRemovePhoto: (id: string) => void
}

const percent = (value: number, total: number) => `${(value / total) * 100}%`

/**
 * The collage sheet as it will be exported (same `computeCollageLayout`
 * geometry, CSS `object-fit: cover` = the export's centred cover crop), plus
 * the tray of photos that are not in the layout.
 */
export function CollageLayoutPreview({
    preset,
    slots,
    tray,
    emptySlotCount,
    canAddPhotos,
    onAddToSlot,
    onUnplaceSlot,
    onPlacePhoto,
    onRemovePhoto,
}: CollageLayoutPreviewProps) {
    const layout = computeCollageLayout(preset, PREVIEW_UNITS)

    return (
        <div className="space-y-4">
            <div className="flex justify-center">
                <div
                    data-testid="collage-sheet"
                    data-preset={preset.id}
                    className="relative overflow-hidden rounded-lg shadow-sm ring-1 ring-border"
                    style={{
                        aspectRatio: `${layout.width} / ${layout.height}`,
                        // Fill the column, but keep tall (portrait) sheets within the viewport.
                        width: `min(100%, calc(70vh * ${preset.aspectRatio}))`,
                        background: COLLAGE_BACKGROUND,
                    }}
                >
                    {layout.slots.map((rect, index) => {
                        const photo = slots[index] ?? null
                        const style = {
                            left: percent(rect.x, layout.width),
                            top: percent(rect.y, layout.height),
                            width: percent(rect.width, layout.width),
                            height: percent(rect.height, layout.height),
                        }
                        return photo ? (
                            <div
                                key={index}
                                className="group absolute overflow-hidden"
                                style={style}
                                data-testid={`collage-slot-${index}`}
                                data-filled="true"
                            >
                                <img src={photo.url} alt={photo.file.name} className="h-full w-full object-cover" />
                                <button
                                    type="button"
                                    onClick={() => onUnplaceSlot(index)}
                                    aria-label={`Take ${photo.file.name} out of the layout`}
                                    title="Take out of the layout"
                                    className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            </div>
                        ) : (
                            // Same look as the upload dropzone: the existing empty/placeholder style.
                            <button
                                key={index}
                                type="button"
                                disabled={!canAddPhotos}
                                onClick={() => onAddToSlot(index)}
                                className="absolute flex flex-col items-center justify-center gap-1 border-2 border-dashed border-muted-foreground/25 bg-muted/40 text-muted-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed"
                                style={style}
                                data-testid={`collage-slot-${index}`}
                                data-filled="false"
                                aria-label={`Add a photo to slot ${index + 1}`}
                            >
                                <Upload className="size-5" aria-hidden />
                                <span className="hidden text-xs sm:inline">Add photo</span>
                            </button>
                        )
                    })}
                </div>
            </div>

            {tray.length > 0 ? (
                <div className="space-y-2" data-testid="collage-tray">
                    <p className="text-xs font-medium text-muted-foreground">
                        Not in layout
                        {emptySlotCount > 0 ? ' · tap a photo to place it' : ' · switch to a layout with more slots or take a photo out'}
                    </p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                        {tray.map((photo) => (
                            <div
                                key={photo.id}
                                className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-muted-foreground/20 bg-muted"
                                data-testid="collage-tray-item"
                            >
                                <button
                                    type="button"
                                    onClick={() => onPlacePhoto(photo.id)}
                                    disabled={emptySlotCount === 0}
                                    aria-label={`Place ${photo.file.name} in the layout`}
                                    className="group block h-full w-full disabled:cursor-default"
                                >
                                    <img src={photo.url} alt="" className="h-full w-full object-cover" />
                                    {emptySlotCount > 0 ? (
                                        <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
                                            <ImagePlus className="size-4" aria-hidden />
                                        </span>
                                    ) : null}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onRemovePhoto(photo.id)}
                                    aria-label={`Delete ${photo.file.name}`}
                                    title="Delete photo"
                                    className="absolute top-0.5 right-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
                                >
                                    <Trash2 className="h-3 w-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            ) : null}
        </div>
    )
}
