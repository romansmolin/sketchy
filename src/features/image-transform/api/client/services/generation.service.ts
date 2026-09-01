import { apiClient } from '@/shared/api/client/axios.config'
import type { GenerationStyleId } from '@/shared/config/generation-styles'

export interface Generation {
    id: string
    userId: string
    style: GenerationStyleId
    status: 'processing' | 'completed' | 'failed'
    inputImageUrl: string | null
    outputImageUrl: string | null
    costCredits: number
    errorMessage: string | null
    createdAt: string
    updatedAt: string
}

export interface CreateGenerationResponse {
    id: string
    message: string
}

export interface GetGenerationsResponse {
    generations: Generation[]
}

export interface GetGalleryResponse {
    generations: Generation[]
}

/**
 * Create a new image generation
 */
export async function createGeneration(
    file: File,
    style: GenerationStyleId,
): Promise<CreateGenerationResponse> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('style', style)

    const response = await apiClient.post<CreateGenerationResponse>('/api/generations', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    })

    return response.data
}

/**
 * Get user's generations
 */
export async function getGenerations(limit = 10): Promise<GetGenerationsResponse> {
    const response = await apiClient.get<GetGenerationsResponse>(`/api/generations?limit=${limit}`)
    return response.data
}

/**
 * Get user's gallery generations (completed outputs only)
 */
export async function getGallery(limit = 24, offset = 0): Promise<GetGalleryResponse> {
    const response = await apiClient.get<GetGalleryResponse>(
        `/api/generations/gallery?limit=${limit}&offset=${offset}`,
    )
    return response.data
}

/**
 * Permanently delete a generation (its files and record).
 */
export async function deleteGeneration(id: string): Promise<void> {
    await apiClient.delete(`/api/generations/${id}`)
}

/**
 * Same-origin URL that streams the output image as a file download.
 */
export function downloadHref(id: string): string {
    return `/api/generations/${id}/download`
}
