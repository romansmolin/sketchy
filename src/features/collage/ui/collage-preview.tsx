'use client'

import { X } from 'lucide-react'
import { MAX_COLLAGE_IMAGES, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import type { UseCollageResult } from '../model/use-collage'
import { CollageLayoutPreview } from './collage-layout-preview'

/** Right column: the layout sheet, or the photos the AI will blend. */
export function CollagePreview({
    preset,
    photos,
    slots,
    tray,
    emptySlotCount,
    openForSlot,
    removePhoto,
    unplaceSlot,
    placePhoto,
    isExporting,
}: UseCollageResult) {
    const full = photos.length >= MAX_COLLAGE_IMAGES

    if (preset.kind === 'layout') {
        return (
            <div className="p-4 md:p-6">
                <CollageLayoutPreview
                    preset={preset}
                    slots={slots}
                    tray={tray}
                    emptySlotCount={emptySlotCount}
                    canAddPhotos={!full && !isExporting}
                    onAddToSlot={openForSlot}
                    onUnplaceSlot={unplaceSlot}
                    onPlacePhoto={placePhoto}
                    onRemovePhoto={removePhoto}
                />
            </div>
        )
    }

    if (photos.length === 0) {
        return (
            <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
                Add {MIN_COLLAGE_IMAGES}–{MAX_COLLAGE_IMAGES} photos to blend them into one image.
            </div>
        )
    }

    return (
        <div className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-4 md:p-6" data-testid="collage-file-list">
            {photos.map((photo) => (
                <div
                    key={photo.id}
                    className="relative aspect-square overflow-hidden rounded-lg border border-muted-foreground/20 bg-muted"
                    data-testid="collage-file-item"
                >
                    <img src={photo.url} alt={photo.file.name} className="h-full w-full object-cover" />
                    <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label={`Remove ${photo.file.name}`}
                        className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                    >
                        <X className="h-3 w-3" />
                    </button>
                </div>
            ))}
        </div>
    )
}
