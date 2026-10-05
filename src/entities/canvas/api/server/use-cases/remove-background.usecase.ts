import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import type { IBackgroundRemovalProvider } from '../interfaces/background-removal-provider.interface'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { CANVAS_REMOVE_BACKGROUND_COST_CREDITS } from '@/shared/config/canvas-pricing.config'

export interface RemoveBackgroundResult {
    version: { id: string; imageUrl: string }
}

const REMOVE_BACKGROUND_PROMPT = 'Remove background'

const extensionForMime = (mimeType: string): string => {
    if (mimeType.includes('webp')) return '.webp'
    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return '.jpeg'
    return '.png'
}

/**
 * Removes the background of a project version's image and stores the result as
 * a new version (parent = source), so the canvas can reference it like any
 * other project image. Charged only after the new version is stored.
 */
@injectable()
export class RemoveBackgroundUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('IBackgroundRemovalProvider') private provider: IBackgroundRemovalProvider,
    ) {}

    async execute(userId: string, projectId: string, versionId: string): Promise<RemoveBackgroundResult> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const source = await this.repo.findVersionById(versionId)
        if (!source || source.projectId !== projectId || source.status !== 'completed' || !source.imageUrl) {
            throw AppError.notFoundError('Version not found')
        }

        if (!this.provider.isAvailable()) {
            throw new AppError('Background removal is not available yet', ErrorCode.INTERNAL_ERROR, 503)
        }

        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < CANVAS_REMOVE_BACKGROUND_COST_CREDITS) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const version = await this.repo.createVersion({
            projectId,
            parentVersionId: source.id,
            prompt: REMOVE_BACKGROUND_PROMPT,
            status: 'processing',
            costCredits: CANVAS_REMOVE_BACKGROUND_COST_CREDITS,
        })

        let imageUrl: string
        try {
            const response = await fetch(source.imageUrl)
            if (!response.ok) {
                throw new Error(`Failed to fetch the source image (${response.status})`)
            }
            const result = await this.provider.removeBackground({
                buffer: Buffer.from(await response.arrayBuffer()),
                mimeType: response.headers.get('content-type') ?? 'image/png',
            })

            imageUrl = await LocalStorage.saveProjectImage(
                userId,
                projectId,
                version.id,
                result.buffer,
                extensionForMime(result.mimeType),
            )
            await this.repo.updateVersion(version.id, { status: 'completed', imageUrl })
            await this.repo.touchProject(projectId)
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Background removal failed'
            console.error('[RemoveBackgroundUseCase] failed', { projectId, versionId: version.id, userId, message })
            await this.repo.updateVersion(version.id, { status: 'failed', errorMessage: message })
            throw error
        }

        // Deduct only after a delivered result; bookkeeping failures must not rewind it.
        try {
            await this.creditRepo.spendCredits({
                userId,
                amount: CANVAS_REMOVE_BACKGROUND_COST_CREDITS,
                reason: 'Canvas background removal',
                editVersionId: version.id,
            })
        } catch (error) {
            console.error('[RemoveBackgroundUseCase] credit bookkeeping failed after success', {
                projectId,
                versionId: version.id,
                userId,
                error: error instanceof Error ? error.message : error,
            })
        }

        return { version: { id: version.id, imageUrl } }
    }
}
