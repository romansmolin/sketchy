'use client'

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { prepareImageUpload, uploadErrorMessage } from '@/shared/lib/upload/prepare-image-upload'
import {
    IMAGE_UPLOAD_ACCEPT,
    UNSUPPORTED_IMAGE_MESSAGE,
    validateImageUploadSize,
} from '@/shared/lib/upload/upload-formats'
import { MIN_COLLAGE_IMAGES, MAX_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import { createCollage } from '../api/client/services/collage.service'
import { COLLAGE_PRESETS, getCollagePreset } from './collage-presets'
import { collageReducer, createCollageState, trayImageIds } from './collage-state'
import { renderCollage } from './render-collage'

// Several resized photos travel in one request (AI blend); stay safely under
// Vercel's ~4.5MB hard cap on a Serverless Function's request body.
const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024
const DOWNLOAD_FILENAME = 'collage.jpg'

export interface CollagePhoto {
    id: string
    file: File
    /** Object URL for previews and export. */
    url: string
}

function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const anchor = window.document.createElement('a')
    anchor.href = url
    anchor.download = filename
    window.document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    // Revoke after the click has been handled so the download can start.
    setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function useCollage() {
    const router = useRouter()
    const [state, dispatch] = useReducer(collageReducer, undefined, () => createCollageState())
    const [photos, setPhotos] = useState<CollagePhoto[]>([])
    const [prompt, setPrompt] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isExporting, setIsExporting] = useState(false)

    const photosRef = useRef<CollagePhoto[]>([])
    /** Slot the next upload should land in (set when an empty slot is clicked). */
    const targetSlotRef = useRef<number | null>(null)

    useEffect(() => {
        photosRef.current = photos
    }, [photos])

    // Revoke every preview URL when the page goes away.
    useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), [])

    const preset = getCollagePreset(state.presetId)
    const photoById = useMemo(() => new Map(photos.map((photo) => [photo.id, photo])), [photos])

    const onDrop = useCallback(async (accepted: File[]) => {
        const targetSlot = targetSlotRef.current ?? undefined
        targetSlotRef.current = null

        // A DNG without a usable preview is skipped with a toast; the other photos still go in.
        const prepared = await Promise.all(
            accepted.map((file) =>
                prepareImageUpload(file, {
                    maxDimension: 1280,
                    quality: 0.75,
                    skipIfUnderBytes: 400 * 1024,
                }).catch((error: unknown) => {
                    toast.error(uploadErrorMessage(error))
                    return null
                }),
            ),
        )
        const resized = prepared.filter((file): file is File => file !== null)

        const current = photosRef.current
        let total = current.reduce((sum, photo) => sum + photo.file.size, 0)
        const added: CollagePhoto[] = []
        for (const file of resized.slice(0, MAX_COLLAGE_IMAGES - current.length)) {
            if (total + file.size > MAX_TOTAL_UPLOAD_BYTES) {
                toast.error('These photos are too large together. Remove one or use smaller photos.')
                break
            }
            total += file.size
            added.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) })
        }
        if (added.length === 0) return

        photosRef.current = [...current, ...added]
        setPhotos(photosRef.current)
        dispatch({ type: 'ADD_IMAGES', ids: added.map((photo) => photo.id), targetSlot })
    }, [])

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        targetSlotRef.current = null
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-invalid-type') {
            toast.error(UNSUPPORTED_IMAGE_MESSAGE)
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
        // A cancelled slot picker must not redirect the next regular upload.
        onFileDialogCancel: () => {
            targetSlotRef.current = null
        },
        accept: IMAGE_UPLOAD_ACCEPT,
        validator: validateImageUploadSize,
        multiple: true,
        maxFiles: MAX_COLLAGE_IMAGES,
        disabled: isSubmitting || photos.length >= MAX_COLLAGE_IMAGES,
    })

    /** Opens the file picker; the first chosen photo goes into `slotIndex`. */
    const openForSlot = useCallback(
        (slotIndex: number) => {
            targetSlotRef.current = slotIndex
            dropzone.open()
        },
        [dropzone],
    )

    const removePhoto = useCallback((id: string) => {
        const photo = photosRef.current.find((candidate) => candidate.id === id)
        if (!photo) return
        URL.revokeObjectURL(photo.url)
        photosRef.current = photosRef.current.filter((candidate) => candidate.id !== id)
        setPhotos(photosRef.current)
        dispatch({ type: 'REMOVE_IMAGE', id })
    }, [])

    const selectPreset = useCallback((presetId: string) => dispatch({ type: 'SELECT_PRESET', presetId }), [])
    const unplaceSlot = useCallback((slotIndex: number) => dispatch({ type: 'UNPLACE_SLOT', slotIndex }), [])
    const placePhoto = useCallback(
        (id: string, slotIndex?: number) => dispatch({ type: 'PLACE_IMAGE', id, slotIndex }),
        [],
    )

    /** Photos in upload order (AI blend sends them all). */
    const orderedPhotos = useMemo(
        () => state.imageIds.map((id) => photoById.get(id)).filter((photo): photo is CollagePhoto => !!photo),
        [state.imageIds, photoById],
    )
    const slots = state.slots.map((id) => (id ? (photoById.get(id) ?? null) : null))
    const tray = trayImageIds(state)
        .map((id) => photoById.get(id))
        .filter((photo): photo is CollagePhoto => !!photo)
    const emptySlotCount = slots.filter((photo) => photo === null).length

    const canSubmit =
        preset.kind === 'ai-blend' &&
        orderedPhotos.length >= MIN_COLLAGE_IMAGES &&
        prompt.trim().length > 0 &&
        !isSubmitting

    /** AI blend: the original Gemini collage flow. */
    const submit = useCallback(async () => {
        if (!canSubmit) return
        setIsSubmitting(true)
        try {
            const { project } = await createCollage(
                orderedPhotos.map((photo) => photo.file),
                prompt.trim(),
            )
            router.push(`/editor/${project.id}/chat`)
        } catch (error) {
            toast.error(apiErrorMessage(error) ?? 'Failed to create collage')
            setIsSubmitting(false)
        }
    }, [canSubmit, orderedPhotos, prompt, router])

    const canDownload = preset.kind === 'layout' && slots.length > 0 && emptySlotCount === 0 && !isExporting

    /** Layout presets: render exactly as previewed and download. Free, no upload. */
    const download = useCallback(async () => {
        if (!canDownload || preset.kind !== 'layout') return
        setIsExporting(true)
        try {
            const blob = await renderCollage(
                preset,
                slots.map((photo) => photo?.url ?? null),
            )
            downloadBlob(blob, DOWNLOAD_FILENAME)
        } catch (error) {
            console.error('Collage export failed:', error)
            toast.error("Couldn't create the collage image. Please try again.")
        } finally {
            setIsExporting(false)
        }
    }, [canDownload, preset, slots])

    return {
        presets: COLLAGE_PRESETS,
        preset,
        selectPreset,
        dropzone,
        photos: orderedPhotos,
        slots,
        tray,
        emptySlotCount,
        openForSlot,
        removePhoto,
        unplaceSlot,
        placePhoto,
        prompt,
        setPrompt,
        isSubmitting,
        canSubmit,
        submit,
        isExporting,
        canDownload,
        download,
    }
}

export type UseCollageResult = ReturnType<typeof useCollage>
