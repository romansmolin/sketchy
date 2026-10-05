import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { IImageEditProvider } from '../interfaces/image-edit-provider.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import type { EditProject, EditVersion } from '../../../model/types'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { ImageProcessor } from '@/shared/lib/storage/image-processor'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { toAiError } from '@/shared/lib/ai/gemini/gemini-errors'
import {
    COLLAGE_COST_CREDITS,
    MIN_COLLAGE_IMAGES,
    MAX_COLLAGE_IMAGES,
} from '@/shared/config/edit-pricing.config'

export interface CreateCollageProjectInput {
    files: { buffer: Buffer; mimeType: string }[]
    prompt: string
}

const extensionForMime = (mimeType: string): string => {
    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return '.jpeg'
    return '.png'
}

/**
 * Creates a project from several source photos merged by the AI into one
 * image in a single step. The merged result becomes the completed root
 * version; the source photos themselves are not persisted. Editing continues
 * from there through the normal chat flow (ApplyEditUseCase).
 */
@injectable()
export class CreateCollageProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('IImageEditProvider') private provider: IImageEditProvider,
    ) {}

    async execute(userId: string, input: CreateCollageProjectInput): Promise<{ project: EditProject; version: EditVersion }> {
        if (input.files.length < MIN_COLLAGE_IMAGES) {
            throw AppError.validationError('Not enough photos', [
                { field: 'files', message: `Add at least ${MIN_COLLAGE_IMAGES} photos` },
            ])
        }
        if (input.files.length > MAX_COLLAGE_IMAGES) {
            throw AppError.validationError('Too many photos', [
                { field: 'files', message: `Use at most ${MAX_COLLAGE_IMAGES} photos` },
            ])
        }
        if (!input.prompt.trim()) {
            throw AppError.validationError('Prompt is required', [
                { field: 'prompt', message: 'Describe how to combine the photos' },
            ])
        }

        for (const file of input.files) {
            const validation = await ImageProcessor.validateImage(file.buffer)
            if (!validation.valid) {
                throw AppError.validationError('Invalid image', [
                    { field: 'files', message: validation.error || 'Invalid image' },
                ])
            }
        }

        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < COLLAGE_COST_CREDITS) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const project = await this.repo.createProject(userId, input.prompt.slice(0, 60) || 'Collage')

        const version = await this.repo.createVersion({
            projectId: project.id,
            prompt: input.prompt,
            status: 'processing',
            costCredits: COLLAGE_COST_CREDITS,
        })

        let completed: EditVersion
        try {
            const result = await this.provider.editImage({
                images: input.files.map((file) => ({ buffer: file.buffer, mimeType: file.mimeType })),
                prompt: input.prompt,
            })

            if (result.kind === 'text') {
                // No image came back (e.g. a clarifying question) — there is
                // nothing usable to seed a project with, so don't leave an
                // empty project behind.
                await this.repo.deleteProject(project.id)
                throw new AppError(
                    result.text || 'The AI could not merge these photos. Try a different prompt.',
                    ErrorCode.INVALID_INPUT,
                    400,
                )
            }

            const imageUrl = await LocalStorage.saveProjectImage(
                userId,
                project.id,
                version.id,
                result.buffer,
                extensionForMime(result.mimeType),
            )

            completed = await this.repo.updateVersion(version.id, {
                status: 'completed',
                imageUrl,
            })
        } catch (error) {
            console.error('[CreateCollageProjectUseCase] collage failed', {
                projectId: project.id,
                userId,
                message: error instanceof Error ? error.message : error,
            })
            // Nothing usable was produced: don't leave a stuck empty project.
            await this.repo.deleteProject(project.id)
            throw toAiError(error)
        }

        try {
            await this.creditRepo.spendCredits({
                userId,
                amount: COLLAGE_COST_CREDITS,
                reason: `Collage: ${input.prompt.slice(0, 120)}`,
                editVersionId: version.id,
            })
        } catch (error) {
            console.error('[CreateCollageProjectUseCase] credit bookkeeping failed after a successful collage', {
                projectId: project.id,
                versionId: version.id,
                userId,
                error: error instanceof Error ? error.message : error,
            })
        }

        return { project, version: completed }
    }
}
