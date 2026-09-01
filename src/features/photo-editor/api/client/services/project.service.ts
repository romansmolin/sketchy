import { apiClient } from '@/shared/api/client/axios.config'
import type { EditVersionStatus } from '@/entities/edit-project/model/types'

export interface ProjectDto {
    id: string
    name: string
    createdAt: string
    updatedAt: string
}

export interface ProjectListItemDto extends ProjectDto {
    thumbnailUrl: string | null
}

export interface VersionDto {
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

export async function createProject(file: File): Promise<{ project: ProjectDto; version: VersionDto }> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await apiClient.post('/api/projects', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
}

export async function getProjects(): Promise<{ projects: ProjectListItemDto[] }> {
    const response = await apiClient.get('/api/projects')
    return response.data
}

export async function getProject(id: string): Promise<{ project: ProjectDto; versions: VersionDto[] }> {
    const response = await apiClient.get(`/api/projects/${id}`)
    return response.data
}

export async function applyEdit(
    id: string,
    prompt: string,
    baseVersionId?: string,
): Promise<{ version: VersionDto }> {
    const response = await apiClient.post(`/api/projects/${id}/edits`, { prompt, baseVersionId })
    return response.data
}

export async function deleteProject(id: string): Promise<void> {
    await apiClient.delete(`/api/projects/${id}`)
}

export function versionDownloadHref(projectId: string, versionId: string): string {
    return `/api/projects/${projectId}/versions/${versionId}/download`
}
