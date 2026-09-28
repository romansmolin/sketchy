'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { MIN_COLLAGE_IMAGES, MAX_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import { createCollage } from '../api/client/services/collage.service'

const MAX_FILE_SIZE = 5 * 1024 * 1024

export function useCollage() {
    const router = useRouter()
    const [files, setFiles] = useState<File[]>([])
    const [prompt, setPrompt] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [previewUrls, setPreviewUrls] = useState<string[]>([])

    useEffect(() => {
        const urls = files.map((file) => URL.createObjectURL(file))
        setPreviewUrls(urls)
        return () => urls.forEach((url) => URL.revokeObjectURL(url))
    }, [files])

    const onDrop = useCallback((accepted: File[]) => {
        setFiles((current) => [...current, ...accepted].slice(0, MAX_COLLAGE_IMAGES))
    }, [])

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-too-large') {
            toast.error('File too large (max 5MB per photo)')
            return
        }
        if (error.code === 'file-invalid-type') {
            toast.error('Unsupported format. Use PNG or JPEG')
            return
        }
        if (error.code === 'too-many-files') {
            toast.error(`Use at most ${MAX_COLLAGE_IMAGES} photos`)
            return
        }
        toast.error(error.message)
    }, [])

    const dropzone = useDropzone({
        onDrop,
        onDropRejected,
        accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
        multiple: true,
        maxSize: MAX_FILE_SIZE,
        maxFiles: MAX_COLLAGE_IMAGES,
        disabled: isSubmitting || files.length >= MAX_COLLAGE_IMAGES,
    })

    const removeFile = useCallback((index: number) => {
        setFiles((current) => current.filter((_, i) => i !== index))
    }, [])

    const canSubmit = useMemo(
        () => files.length >= MIN_COLLAGE_IMAGES && prompt.trim().length > 0 && !isSubmitting,
        [files.length, prompt, isSubmitting],
    )

    const submit = useCallback(async () => {
        if (!canSubmit) return
        setIsSubmitting(true)
        try {
            const { project } = await createCollage(files, prompt.trim())
            router.push(`/editor/${project.id}`)
        } catch (error) {
            toast.error(apiErrorMessage(error) ?? 'Failed to create collage')
            setIsSubmitting(false)
        }
    }, [canSubmit, files, prompt, router])

    return {
        dropzone,
        files,
        previewUrls,
        removeFile,
        prompt,
        setPrompt,
        isSubmitting,
        canSubmit,
        submit,
    }
}
