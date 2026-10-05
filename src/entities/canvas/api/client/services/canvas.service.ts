import { apiClient } from '@/shared/api/client/axios.config'
import type { CanvasDocument } from '../../../model/types'
import type { CanvasRedesignVariant } from '../../../model/redesign/types'

export interface ProjectCanvasImageDto {
    versionId: string
    url: string
}

export interface ProjectCanvasSummaryDto {
    id: string
    name: string
    position: number
    /** Null when the stored document no longer passes the schema. */
    document: CanvasDocument | null
    updatedAt: string
}

export interface ProjectCanvasesDto {
    /** Primary canvas first; empty for projects that never opened the canvas editor. */
    canvases: ProjectCanvasSummaryDto[]
    baseImage: ProjectCanvasImageDto | null
    images: ProjectCanvasImageDto[]
}

export async function listProjectCanvases(projectId: string, signal?: AbortSignal): Promise<ProjectCanvasesDto> {
    const response = await apiClient.get(`/api/projects/${projectId}/canvases`, { signal })
    return response.data
}

export async function createProjectCanvas(
    projectId: string,
    input: { name: string; document: CanvasDocument },
): Promise<ProjectCanvasSummaryDto> {
    const response = await apiClient.post(`/api/projects/${projectId}/canvases`, input)
    return response.data.canvas
}

export async function saveCanvas(projectId: string, canvasId: string, document: CanvasDocument): Promise<void> {
    await apiClient.put(`/api/projects/${projectId}/canvases/${canvasId}`, { document })
}

export async function deleteProjectCanvas(projectId: string, canvasId: string): Promise<void> {
    await apiClient.delete(`/api/projects/${projectId}/canvases/${canvasId}`)
}

export interface GenerateCreativeSeriesInput {
    /** Idempotency key: new for every paid attempt, reused only to retry that attempt. */
    requestId: string
    sourceVersionId: string
    presetIds: string[]
    templateId?: string | null
    baseCanvasId?: string | null
    texts?: { headline?: string; subtitle?: string; cta?: string }
}

/** Paid: creates one canvas per format from a project image. */
export async function generateCreativeSeries(
    projectId: string,
    input: GenerateCreativeSeriesInput,
): Promise<{ runId: string; canvases: ProjectCanvasSummaryDto[] }> {
    const response = await apiClient.post(`/api/projects/${projectId}/canvases/series`, input)
    return response.data
}

/** Charges for an HD export that the browser already rendered. */
export async function chargeCanvasHdExport(projectId: string): Promise<{ balance: number }> {
    const response = await apiClient.post(`/api/projects/${projectId}/canvas/hd-export`)
    return response.data
}

export async function removeCanvasImageBackground(
    projectId: string,
    versionId: string,
): Promise<{ version: { id: string; imageUrl: string } }> {
    const response = await apiClient.post(`/api/projects/${projectId}/canvas/remove-background`, {
        versionId,
    })
    return response.data
}

export interface RedesignProjectCanvasInput {
    /** Idempotency key: new for every paid attempt, reused only to retry that attempt. */
    requestId: string
    document: CanvasDocument
    instruction?: string
    preview: { mimeType: 'image/png'; data: string }
}

/** Paid AI redesign. Resolves to validated variants; never changes the stored canvas. */
export async function redesignProjectCanvas(
    projectId: string,
    input: RedesignProjectCanvasInput,
): Promise<{ runId: string; variants: CanvasRedesignVariant[] }> {
    const response = await apiClient.post(`/api/projects/${projectId}/canvas/redesign`, input)
    return response.data
}

/** Same-origin URL for a project version's image (the bucket has no CORS; keeps canvases exportable). */
export function projectVersionImageUrl(projectId: string, versionId: string): string {
    return `/api/projects/${projectId}/versions/${versionId}/image`
}
