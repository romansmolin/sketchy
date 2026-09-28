'use client'

import { Loader2, Sparkles, Upload, X } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { COLLAGE_COST_CREDITS, MAX_COLLAGE_IMAGES, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import type { useCollage } from '../model/use-collage'

type CollageControlsProps = ReturnType<typeof useCollage>

export function CollageControls({
    dropzone,
    files,
    previewUrls,
    removeFile,
    prompt,
    setPrompt,
    isSubmitting,
    canSubmit,
    submit,
}: CollageControlsProps) {
    return (
        <div className="space-y-6">
            <div
                {...dropzone.getRootProps()}
                data-testid="collage-dropzone"
                className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
                    files.length >= MAX_COLLAGE_IMAGES ? 'opacity-60' : 'cursor-pointer hover:bg-muted/50'
                } ${dropzone.isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}`}
            >
                <input {...dropzone.getInputProps()} />
                <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">
                    {dropzone.isDragActive ? 'Drop here...' : `Add ${MIN_COLLAGE_IMAGES}–${MAX_COLLAGE_IMAGES} photos`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">PNG, JPEG (max 5MB each)</p>
            </div>

            {files.length > 0 && (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4" data-testid="collage-file-list">
                    {files.map((file, index) => (
                        <div
                            key={`${file.name}-${index}`}
                            className="relative aspect-square overflow-hidden rounded-lg border border-muted-foreground/20 bg-muted"
                            data-testid="collage-file-item"
                        >
                            <img
                                src={previewUrls[index]}
                                alt={file.name}
                                className="h-full w-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => removeFile(index)}
                                aria-label={`Remove ${file.name}`}
                                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        </div>
                    ))}
                </div>
            )}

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

            <Button
                onClick={submit}
                disabled={!canSubmit}
                className="h-12 w-full text-lg"
                size="lg"
                data-testid="collage-submit"
            >
                {isSubmitting ? (
                    <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Creating collage...
                    </>
                ) : (
                    <>
                        <Sparkles className="mr-2 h-5 w-5" />
                        Create Collage · {COLLAGE_COST_CREDITS} credits
                    </>
                )}
            </Button>
            {files.length > 0 && files.length < MIN_COLLAGE_IMAGES && (
                <p className="text-xs text-amber-500">Add at least {MIN_COLLAGE_IMAGES} photos to continue.</p>
            )}
        </div>
    )
}
