'use client'

import { useEffect, useState } from 'react'
import { listProjectCanvases, projectVersionImageUrl } from '@/entities/canvas'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import type { ToolProjectImage } from '../ui/photo-controls'

interface ProjectImagesState {
    projectId: string
    status: 'ready' | 'error'
    error: string | null
    images: ToolProjectImage[]
}

/** The project's images (completed versions, oldest first) with same-origin previews. */
export function useProjectImages(projectId: string) {
    const [state, setState] = useState<ProjectImagesState | null>(null)

    useEffect(() => {
        const controller = new AbortController()
        listProjectCanvases(projectId, controller.signal)
            .then(({ images }) =>
                setState({
                    projectId,
                    status: 'ready',
                    error: null,
                    images: images.map((image) => ({
                        versionId: image.versionId,
                        previewUrl: projectVersionImageUrl(projectId, image.versionId),
                    })),
                })
            )
            .catch((error) => {
                if (controller.signal.aborted) return
                setState({ projectId, status: 'error', error: apiErrorMessage(error) ?? 'Could not load the project', images: [] })
            })
        return () => controller.abort()
    }, [projectId])

    const current = state?.projectId === projectId ? state : null
    return {
        status: current?.status ?? ('loading' as const),
        error: current?.error ?? null,
        images: current?.images ?? [],
    }
}
