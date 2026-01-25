'use client'

import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { FolderOpen, Plus, Trash2 } from 'lucide-react'
import Image from 'next/image'
import { type DropzoneOptions, FileRejection, useDropzone } from 'react-dropzone'

import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/css/utils'
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselPrevious,
    CarouselNext,
} from '@/shared/ui/carousel'

interface CustomMediaUploaderProps {
    onFileSelect: (files: File[]) => void
    previewUrls?: string[]
    setPreviewUrls?: (urls: string[]) => void
    description: string
    showPreview?: boolean
    maxFiles?: number
    onlyImage?: boolean
    accept?: DropzoneOptions['accept']
    className?: string
    dropzoneClassName?: string
    illustration?: ReactNode // kept for backward compat; not used
}

export function CustomMediaUploader({
    onFileSelect,
    previewUrls = [],
    setPreviewUrls,
    showPreview = false,
    maxFiles = 1,
    description,
    onlyImage = false,
    accept,
    className,
    dropzoneClassName,
}: CustomMediaUploaderProps) {
    const [error, setError] = useState<string | null>(null)

    const onDrop = useCallback(
        (acceptedFiles: File[]) => {
            setError(null)
            if (!acceptedFiles) return

            if (previewUrls.length > 0) previewUrls.forEach((url) => URL.revokeObjectURL(url))

            if (showPreview && acceptedFiles.length > 0) {
                const localPreviewUrls = acceptedFiles.map((file) => URL.createObjectURL(file))
                setPreviewUrls?.(localPreviewUrls)
            }

            onFileSelect(acceptedFiles)
        },
        [onFileSelect, previewUrls, setPreviewUrls, showPreview],
    )

    const onDropRejected = useCallback(
        (rejections: FileRejection[]) => {
            if (!rejections.length) return

            const err = rejections[0]?.errors?.[0]
            if (!err) return

            const messages: Partial<Record<string, string>> = {
                'file-too-large': 'Max file size is 50 MB.',
                'file-invalid-type': 'Unsupported file type.',
                'too-many-files': `Maximum ${maxFiles} file${maxFiles === 1 ? '' : 's'} allowed.`,
            }

            setError(messages[err.code] ?? err.message)
        },
        [maxFiles],
    )

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        onDropRejected,
        maxFiles,
        maxSize: 50 * 1024 * 1024,
        accept:
            accept ??
            ({
                'image/png': [],
                'image/jpg': [],
                'image/jpeg': [],
                'image/webp': [],
                'image/dng': [],
                ...(!onlyImage ? { 'video/*': [] } : {}),
            } as const),
    })

    const hasVideo = useMemo(
        () =>
            previewUrls.some(
                (url) =>
                    url.includes('video') ||
                    url.includes('.mp4') ||
                    url.includes('.mov') ||
                    url.includes('.webm') ||
                    url.includes('.MP4'),
            ),
        [previewUrls],
    )

    const shouldShowPreview = showPreview && previewUrls.length > 0
    const shouldShowClearButton = showPreview && previewUrls.length > 0 && !!setPreviewUrls

    const stopPropagation = (e: React.MouseEvent) => e.stopPropagation()

    return (
        <div className={cn('flex flex-col gap-2 flex-1', className)}>
            <div
                {...getRootProps()}
                className={cn(
                    'border border-dashed border-primary bg-card rounded-md p-5 flex justify-center items-center transition-colors duration-300 w-full h-[360px] overflow-hidden',
                    isDragActive && 'bg-primary/50',
                    dropzoneClassName,
                )}
            >
                <input {...getInputProps()} />

                {shouldShowPreview ? (
                    <div
                        className="relative w-full h-full flex justify-center items-center"
                        onClick={stopPropagation}
                    >
                        {previewUrls.length === 1 ? (
                            hasVideo ? (
                                <video
                                    controls
                                    className="w-full h-full object-contain rounded"
                                    src={previewUrls[0]}
                                    onClick={stopPropagation}
                                />
                            ) : (
                                <Image
                                    alt="Preview"
                                    className="w-full h-full object-contain rounded"
                                    src={previewUrls[0]}
                                    onClick={stopPropagation}
                                />
                            )
                        ) : (
                            <Carousel className="w-full h-full">
                                <CarouselContent className="h-full">
                                    {previewUrls.map((previewUrl) => (
                                        <CarouselItem key={previewUrl} className="h-full">
                                            <div className="p-2 h-full">
                                                <div className="flex items-center justify-center h-full">
                                                    <Image
                                                        alt="Post preview"
                                                        className="w-full h-full object-contain rounded-lg"
                                                        height={300}
                                                        src={previewUrl}
                                                        width={300}
                                                        onClick={stopPropagation}
                                                    />
                                                </div>
                                            </div>
                                        </CarouselItem>
                                    ))}
                                </CarouselContent>
                                <CarouselPrevious className="-left-4" />
                                <CarouselNext className="-right-4" />
                            </Carousel>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col gap-3 justify-center items-center text-center">
                        <FolderOpen className="size-16 text-primary" />

                        {isDragActive ? (
                            <div>File uploading...</div>
                        ) : (
                            <div className="flex flex-col gap-4">
                                <span className="italic text-sm">{description}</span>
                                <Button size="lg">
                                    <Plus className="size-4" />
                                    Select files
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {shouldShowClearButton && (
                <Button
                    className="w-full"
                    size="lg"
                    variant="destructive"
                    onClick={() => setPreviewUrls?.([])}
                >
                    <Trash2 />
                    Clear media
                </Button>
            )}

            {error && <p className="text-sm text-destructive mt-1">{error}</p>}
        </div>
    )
}
