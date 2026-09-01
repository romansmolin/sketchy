/**
 * Generation domain types
 */

import type { GenerationStyleId } from '@/shared/config/generation-styles'

export type GenerationStyle = GenerationStyleId
export type GenerationStatus = 'processing' | 'completed' | 'failed'

export interface Generation {
    id: string
    userId: string
    style: GenerationStyle
    status: GenerationStatus
    inputImageUrl: string | null
    outputImageUrl: string | null
    costCredits: number
    errorMessage: string | null
    createdAt: Date
    updatedAt: Date
}

export interface CreateGenerationInput {
    userId: string
    style: GenerationStyle
    inputImageUrl?: string
    costCredits?: number
}

export interface UpdateGenerationInput {
    status?: GenerationStatus
    inputImageUrl?: string
    outputImageUrl?: string
    errorMessage?: string
}
