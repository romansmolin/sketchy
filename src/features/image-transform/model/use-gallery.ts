import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import {
    deleteGeneration,
    getGallery,
    type Generation,
} from '../api/client/services/generation.service'

type UseGalleryOptions = {
    limit?: number
    offset?: number
}

export type GalleryItem = {
    id: string
    imageUrl: string
    style: Generation['style']
    createdAt: string
    title?: string
    credits?: number
}

const mapGalleryItem = (generation: Generation): GalleryItem => {
    return {
        id: generation.id,
        imageUrl: generation.outputImageUrl ?? '',
        style: generation.style,
        createdAt: generation.createdAt,
        credits: generation.costCredits,
    }
}

export function useGallery(options: UseGalleryOptions = {}) {
    const limit = options.limit ?? 24
    const offset = options.offset ?? 0

    const [items, setItems] = useState<GalleryItem[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const loadGallery = useCallback(async () => {
        setIsLoading(true)
        setError(null)

        try {
            const { generations } = await getGallery(limit, offset)
            const mapped = generations
                .filter((item) => item.outputImageUrl)
                .map(mapGalleryItem)
            setItems(mapped)
        } catch (err: any) {
            setError(err?.message ?? 'Failed to load gallery')
        } finally {
            setIsLoading(false)
        }
    }, [limit, offset])

    useEffect(() => {
        void loadGallery()
    }, [loadGallery])

    const remove = useCallback(async (id: string) => {
        let snapshot: GalleryItem[] = []
        setItems((current) => {
            snapshot = current
            return current.filter((item) => item.id !== id)
        })
        try {
            await deleteGeneration(id)
            toast.success('Image deleted')
        } catch (err) {
            setItems(snapshot)
            toast.error(normalizeError(err).message || 'Failed to delete image')
        }
    }, [])

    return {
        items,
        isLoading,
        error,
        refresh: loadGallery,
        remove,
    }
}
