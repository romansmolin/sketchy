'use client'

import { Upload } from 'lucide-react'
import { MAX_COLLAGE_IMAGES, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import type { UseCollageResult } from '../model/use-collage'
import { CollagePresetPicker } from './collage-preset-picker'

/** Left column: layout, photos and (AI blend) the prompt. */
export function CollageSettings({
    presets,
    preset,
    selectPreset,
    dropzone,
    photos,
    prompt,
    setPrompt,
    isSubmitting,
    isExporting,
}: UseCollageResult) {
    const full = photos.length >= MAX_COLLAGE_IMAGES
    const isLayout = preset.kind === 'layout'

    return (
        <div className="flex flex-col gap-6">
            <section className="space-y-3" aria-labelledby="collage-layouts-title">
                <h2 id="collage-layouts-title" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Layout
                </h2>
                <CollagePresetPicker
                    presets={presets}
                    activeId={preset.id}
                    onSelect={selectPreset}
                    disabled={isSubmitting || isExporting}
                />
            </section>

            <div
                {...dropzone.getRootProps()}
                data-testid="collage-dropzone"
                className={`rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                    full ? 'opacity-60' : 'cursor-pointer hover:bg-muted/50'
                } ${dropzone.isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}`}
            >
                <input {...dropzone.getInputProps()} />
                <Upload className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">
                    {dropzone.isDragActive
                        ? 'Drop here...'
                        : full
                          ? `${MAX_COLLAGE_IMAGES} photos added`
                          : isLayout
                            ? `Add photos (up to ${MAX_COLLAGE_IMAGES})`
                            : `Add ${MIN_COLLAGE_IMAGES}–${MAX_COLLAGE_IMAGES} photos`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">PNG, JPEG (max 5MB each) or DNG</p>
            </div>

            {isLayout ? null : (
                <div>
                    <label htmlFor="collage-prompt" className="text-sm font-semibold">
                        How should they combine?
                    </label>
                    <textarea
                        id="collage-prompt"
                        data-testid="collage-prompt"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        placeholder="e.g. Blend these into one cozy travel poster"
                        className="mt-2 w-full resize-none rounded-lg border border-muted-foreground/25 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
                    />
                </div>
            )}
        </div>
    )
}
