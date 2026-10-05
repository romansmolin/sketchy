import { useCallback, useEffect, useState } from 'react'
import { useDropzone, type DropzoneState, type FileRejection } from 'react-dropzone'
import { toast } from 'sonner'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import { prepareImageUpload, uploadErrorMessage } from '@/shared/lib/upload/prepare-image-upload'
import {
    IMAGE_UPLOAD_ACCEPT,
    UNSUPPORTED_IMAGE_MESSAGE,
    validateImageUploadSize,
} from '@/shared/lib/upload/upload-formats'
import {
    createGeneration,
    deleteGeneration as deleteGenerationRequest,
    downloadHref,
    getGenerations,
    type Generation,
} from '../api/client/services/generation.service'
import type { GenerationStyleId } from '@/shared/config/generation-styles'

const triggerDownload = (id: string) => {
    const link = document.createElement('a')
    link.href = downloadHref(id)
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
}

export type TransformStyle = GenerationStyleId

export type ImageTransformDropzone = Pick<
    DropzoneState,
    'getRootProps' | 'getInputProps' | 'isDragActive'
>


type UseImageTransformOptions = {
    recentLimit?: number
    onAfterTransform?: () => void | Promise<void>
}

export function useImageTransform(options: UseImageTransformOptions = {}) {
    const recentLimit = options.recentLimit ?? 10
    const onAfterTransform = options.onAfterTransform

    const [file, setFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [selectedStyle, setSelectedStyle] = useState<TransformStyle | null>(null)
    const [isProcessing, setIsProcessing] = useState(false)
    const [completedGeneration, setCompletedGeneration] = useState<Generation | null>(null)
    const [recentGenerations, setRecentGenerations] = useState<Generation[]>([])

    const loadRecentGenerations = useCallback(async () => {
        try {
            const { generations } = await getGenerations(recentLimit)
            setRecentGenerations(generations)
            return generations
        } catch (error) {
            console.error('Failed to load generations:', error)
            return []
        }
    }, [recentLimit])

    useEffect(() => {
        void loadRecentGenerations()
    }, [loadRecentGenerations])

    useEffect(() => {
        if (!file) {
            setPreviewUrl(null)
            return
        }

        const url = URL.createObjectURL(file)
        setPreviewUrl(url)

        return () => URL.revokeObjectURL(url)
    }, [file])

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const uploadedFile = acceptedFiles[0]
        if (!uploadedFile) return

        try {
            setFile(await prepareImageUpload(uploadedFile))
        } catch (error) {
            toast.error(uploadErrorMessage(error))
            return
        }
        setCompletedGeneration(null)
    }, [])

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return

        if (error.code === 'file-invalid-type') {
            toast.error(UNSUPPORTED_IMAGE_MESSAGE)
            return
        }

        toast.error(error.message)
    }, [])

    const dropzone = useDropzone({
        onDrop,
        onDropRejected,
        accept: IMAGE_UPLOAD_ACCEPT,
        validator: validateImageUploadSize,
        multiple: false,
    })

    const handleTransform = useCallback(async () => {
        if (!file || !selectedStyle) return

        setIsProcessing(true)
        try {
            const response = await createGeneration(file, selectedStyle)
            toast.success('Image transformed successfully!')

            const generations = await loadRecentGenerations()
            const completed = generations.find((g) => g.id === response.id) ?? null
            setCompletedGeneration(completed)

            await onAfterTransform?.()
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Transform failed')
        } finally {
            setIsProcessing(false)
        }
    }, [file, selectedStyle, loadRecentGenerations, onAfterTransform])

    const handleDownload = useCallback(() => {
        if (!completedGeneration) return
        triggerDownload(completedGeneration.id)
    }, [completedGeneration])

    const deleteGeneration = useCallback(
        async (id: string) => {
            try {
                await deleteGenerationRequest(id)
                setRecentGenerations((current) => current.filter((g) => g.id !== id))
                setCompletedGeneration((current) =>
                    current?.id === id ? null : current,
                )
                toast.success('Image deleted')
            } catch (error) {
                toast.error(normalizeError(error).message || 'Failed to delete image')
            }
        },
        [],
    )

    const dropzoneAdapter: ImageTransformDropzone = {
        getRootProps: dropzone.getRootProps,
        getInputProps: dropzone.getInputProps,
        isDragActive: dropzone.isDragActive,
    }

    return {
        file,
        previewUrl,
        selectedStyle,
        setSelectedStyle,
        isProcessing,
        completedGeneration,
        recentGenerations,
        handleTransform,
        handleDownload,
        deleteGeneration,
        downloadGeneration: triggerDownload,
        dropzone: dropzoneAdapter,
    }
}
