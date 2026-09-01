import { useCallback, useEffect, useState } from 'react'
import { useDropzone, type DropzoneState, type FileRejection } from 'react-dropzone'
import { toast } from 'sonner'
import {
    createGeneration,
    getGenerations,
    type Generation,
} from '../api/client/services/generation.service'
import type { GenerationStyleId } from '@/shared/config/generation-styles'

export type TransformStyle = GenerationStyleId

export type ImageTransformDropzone = Pick<
    DropzoneState,
    'getRootProps' | 'getInputProps' | 'isDragActive'
>

const MAX_FILE_SIZE = 5 * 1024 * 1024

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

    const onDrop = useCallback((acceptedFiles: File[]) => {
        const uploadedFile = acceptedFiles[0]
        if (!uploadedFile) return

        setFile(uploadedFile)
        setCompletedGeneration(null)
    }, [])

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return

        if (error.code === 'file-too-large') {
            toast.error('File too large (max 5MB)')
            return
        }

        if (error.code === 'file-invalid-type') {
            toast.error('Unsupported format. Use PNG or JPEG')
            return
        }

        toast.error(error.message)
    }, [])

    const dropzone = useDropzone({
        onDrop,
        onDropRejected,
        accept: {
            'image/png': ['.png'],
            'image/jpeg': ['.jpg', '.jpeg'],
        },
        multiple: false,
        maxSize: MAX_FILE_SIZE,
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
        if (!completedGeneration?.outputImageUrl) return

        const link = document.createElement('a')
        link.href = completedGeneration.outputImageUrl
        link.download = `${selectedStyle ?? 'image'}-output.png`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }, [completedGeneration, selectedStyle])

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
        dropzone: dropzoneAdapter,
    }
}
