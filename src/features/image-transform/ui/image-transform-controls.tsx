import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'
import { Upload, Sparkles, Image as ImageIcon, Loader2 } from 'lucide-react'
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
}: ImageTransformControlsProps) {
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
                                PNG, JPEG, WebP (max 5MB)
                            </p>
                        </div>
                    </div>
                )}
            </div>

            <div>
                <h3 className="text-lg font-semibold mb-4">Choose Style</h3>
                <div className="grid grid-cols-2 gap-4">
                    <button
                        onClick={() => onStyleSelect('comics')}
                        className={`
                            p-6 rounded-lg border-2 transition-all
                            ${
                                selectedStyle === 'comics'
                                    ? 'border-primary bg-primary/10'
                                    : 'border-muted-foreground/25 hover:border-primary/50'
                            }
                        `}
                    >
                        <Sparkles className="w-8 h-8 mb-2 mx-auto" />
                        <h4 className="font-semibold">Comics</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                            Bold colors & outlines
                        </p>
                    </button>

                    <button
                        onClick={() => onStyleSelect('drawing')}
                        className={`
                            p-6 rounded-lg border-2 transition-all
                            ${
                                selectedStyle === 'drawing'
                                    ? 'border-primary bg-primary/10'
                                    : 'border-muted-foreground/25 hover:border-primary/50'
                            }
                        `}
                    >
                        <ImageIcon className="w-8 h-8 mb-2 mx-auto" />
                        <h4 className="font-semibold">Drawing</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                            Pencil sketch effect
                        </p>
                    </button>
                </div>
            </div>

            {creditsSlot && <div>{creditsSlot}</div>}

            <Button
                onClick={onTransform}
                disabled={!file || !selectedStyle || isProcessing}
                className="w-full h-12 text-lg"
                size="lg"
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
                    </>
                )}
            </Button>
        </div>
    )
}
