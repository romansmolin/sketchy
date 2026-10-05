import type { ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/shared/ui/button'
import { Upload, Sparkles, Loader2 } from 'lucide-react'
import { DEFAULT_STYLE_COST, GENERATION_STYLES, getGenerationStyle } from '@/shared/config/generation-styles'
import { PriceTag } from '@/shared/ui/price-tag'
import type { ImageTransformDropzone, TransformStyle } from '../model/use-image-transform'

type ImageTransformControlsProps = {
    dropzone: ImageTransformDropzone
    file: File | null
    previewUrl: string | null
    selectedStyle: TransformStyle | null
    onStyleSelect: (style: TransformStyle) => void
    isProcessing: boolean
    onTransform: () => void
    creditsSlot?: ReactNode
    balance: number
}

export function ImageTransformControls({
    dropzone,
    file,
    previewUrl,
    selectedStyle,
    onStyleSelect,
    isProcessing,
    onTransform,
    creditsSlot,
    balance,
}: ImageTransformControlsProps) {
    const cost = selectedStyle
        ? (getGenerationStyle(selectedStyle)?.costCredits ?? DEFAULT_STYLE_COST)
        : DEFAULT_STYLE_COST
    const canAfford = balance >= cost
    return (
        <div className="space-y-6">
            <div
                {...dropzone.getRootProps()}
                className={`
                    border-2 border-dashed rounded-lg p-12 text-center cursor-pointer
                    transition-colors
                    ${
                        dropzone.isDragActive
                            ? 'border-primary bg-primary/5'
                            : 'border-muted-foreground/25'
                    }
                    ${file ? 'bg-muted/50' : 'hover:bg-muted/50'}
                `}
            >
                <input {...dropzone.getInputProps()} />
                {file ? (
                    <div className="space-y-4">
                        <div className="relative w-full aspect-video overflow-hidden rounded-lg">
                            {previewUrl && (
                                <img
                                    src={previewUrl}
                                    alt="Preview"
                                    className="w-full h-full object-contain"
                                />
                            )}
                        </div>
                        <p className="text-sm font-medium">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                            {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <Upload className="w-16 h-16 mx-auto text-muted-foreground" />
                        <div>
                            <p className="text-lg font-medium">
                                {dropzone.isDragActive
                                    ? 'Drop here...'
                                    : 'Click or drag image'}
                            </p>
                            <p className="text-sm text-muted-foreground mt-2">
                                PNG, JPEG (max 5MB) or DNG
                            </p>
                        </div>
                    </div>
                )}
            </div>

            <div>
                <h3 className="text-lg font-semibold mb-4">Choose Style</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {GENERATION_STYLES.map((style) => {
                        const isActive = selectedStyle === style.id
                        return (
                            <button
                                key={style.id}
                                type="button"
                                onClick={() => onStyleSelect(style.id)}
                                aria-pressed={isActive}
                                data-testid={`style-option-${style.id}`}
                                className={`overflow-hidden rounded-lg border-2 text-left transition-all ${
                                    isActive
                                        ? 'border-primary ring-2 ring-primary/30'
                                        : 'border-muted-foreground/20 hover:border-primary/50'
                                }`}
                            >
                                <div className="aspect-square w-full overflow-hidden bg-muted">
                                    <img
                                        src={style.previewUrl}
                                        alt={`${style.label} style preview`}
                                        loading="lazy"
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <div className="p-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <h4 className="text-sm font-semibold">{style.label}</h4>
                                        <PriceTag cost={style.costCredits} className="text-muted-foreground" />
                                    </div>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {style.description}
                                    </p>
                                </div>
                            </button>
                        )
                    })}
                </div>
            </div>

            {creditsSlot && <div>{creditsSlot}</div>}

            <Button
                onClick={onTransform}
                disabled={!file || !selectedStyle || isProcessing || !canAfford}
                className="w-full h-12 text-lg"
                size="lg"
                data-testid="transform-submit"
            >
                {isProcessing ? (
                    <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Transforming...
                    </>
                ) : (
                    <>
                        <Sparkles className="w-5 h-5 mr-2" />
                        Transform Image
                        <PriceTag cost={cost} className="ml-1" />
                    </>
                )}
            </Button>
            {!canAfford && (
                <p className="text-sm text-amber-500">
                    Not enough credits.{' '}
                    <Link href="/wallet" className="underline">
                        Buy credits
                    </Link>
                </p>
            )}
        </div>
    )
}
