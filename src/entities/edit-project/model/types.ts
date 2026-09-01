/**
 * Chat photo editor domain types. The original upload is the root version
 * (parentVersionId/prompt null, costCredits 0); every successful prompt adds a
 * child version. Versions are never overwritten.
 */

export type EditVersionStatus = 'processing' | 'completed' | 'failed'

export interface EditProject {
    id: string
    userId: string
    name: string
    createdAt: Date
    updatedAt: Date
}

export interface EditVersion {
    id: string
    projectId: string
    parentVersionId: string | null
    prompt: string | null
    status: EditVersionStatus
    imageUrl: string | null
    errorMessage: string | null
    assistantNote: string | null
    costCredits: number
    createdAt: Date
}

export interface EditProjectListItem extends EditProject {
    /** Latest completed version's image, for sidebar thumbnails. */
    thumbnailUrl: string | null
}

export interface CreateEditVersionInput {
    projectId: string
    parentVersionId?: string | null
    prompt?: string | null
    status: EditVersionStatus
    imageUrl?: string | null
    costCredits?: number
}

export interface UpdateEditVersionInput {
    status?: EditVersionStatus
    imageUrl?: string
    errorMessage?: string
    assistantNote?: string
}
