import { apiClient } from '@/shared/api/client/axios.config'
import type { EditVersionStatus } from '@/entities/edit-project/model/types'

export interface CollageVersionDto {
    id: string
    projectId: string
    parentVersionId: string | null
    prompt: string | null
    status: EditVersionStatus
    imageUrl: string | null
    errorMessage: string | null
    assistantNote: string | null
    costCredits: number
    createdAt: string
}

export interface CollageProjectDto {
    id: string
    name: string
    createdAt: string
    updatedAt: string
}

export async function createCollage(
    files: File[],
    prompt: string,
): Promise<{ project: CollageProjectDto; version: CollageVersionDto }> {
    const formData = new FormData()
    files.forEach((file) => formData.append('files', file))
    formData.append('prompt', prompt)
    const response = await apiClient.post('/api/projects/collage', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
}
