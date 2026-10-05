import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { IImageEditProvider } from '../interfaces/image-edit-provider.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import type { EditVersion } from '../../../model/types'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { toAiError } from '@/shared/lib/ai/gemini/gemini-errors'

export interface ApplyEditInput {
    prompt: string
    baseVersionId?: string
}

const extensionForMime = (mimeType: string): string => {
    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return '.jpeg'
    return '.png'
}

@injectable()
export class ApplyEditUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('IImageEditProvider') private provider: IImageEditProvider,
    ) {}

    async execute(userId: string, projectId: string, input: ApplyEditInput): Promise<EditVersion> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const base = await this.resolveBaseVersion(projectId, input.baseVersionId)

        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < EDIT_COST_CREDITS) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const version = await this.repo.createVersion({
            projectId,
            parentVersionId: base.id,
            prompt: input.prompt,
            status: 'processing',
            costCredits: EDIT_COST_CREDITS,
        })

        let completed: EditVersion
        try {
            const source = await fetch(base.imageUrl as string)
            if (!source.ok) {
                throw new Error(`Failed to fetch the base image (${source.status})`)
            }
            const imageBuffer = Buffer.from(await source.arrayBuffer())
            const mimeType = source.headers.get('content-type') ?? 'image/png'

            const result = await this.provider.editImage({
                images: [{ buffer: imageBuffer, mimeType }],
                prompt: input.prompt,
            })

            if (result.kind === 'text') {
                // The model answered with text (e.g. a clarifying question)
                // instead of an image. This is normal product behavior, not a
                // fault: no image was produced, so nothing is charged. The chat
                // renders this as a plain assistant turn, not an error.
                console.info('[ApplyEditUseCase] model answered with text, no image produced', {
                    projectId,
                    versionId: version.id,
                    userId,
                    assistantNote: result.text.slice(0, 200),
                })
                return this.repo.updateVersion(version.id, {
                    status: 'failed',
                    assistantNote: result.text,
                })
            }

            const imageUrl = await LocalStorage.saveProjectImage(
                userId,
                projectId,
                version.id,
                result.buffer,
                extensionForMime(result.mimeType),
            )

            completed = await this.repo.updateVersion(version.id, {
                status: 'completed',
                imageUrl,
            })
            await this.repo.touchProject(projectId)
        } catch (error) {
            console.error('[ApplyEditUseCase] edit failed', {
                projectId,
                versionId: version.id,
                userId,
                message: error instanceof Error ? error.message : error,
            })
            // The chat shows this message; never store a raw provider/infra error.
            const userError = toAiError(error)
            await this.repo.updateVersion(version.id, {
                status: 'failed',
                errorMessage: userError.message,
            })
            throw userError
        }

        // Deduct only after a delivered edit. A bookkeeping failure here must not
        // rewind the version — the user already has the image.
        try {
            await this.creditRepo.spendCredits({
                userId,
                amount: EDIT_COST_CREDITS,
                reason: `Photo edit: ${input.prompt.slice(0, 120)}`,
                editVersionId: version.id,
            })
        } catch (error) {
            console.error('[ApplyEditUseCase] credit bookkeeping failed after a successful edit', {
                projectId,
                versionId: version.id,
                userId,
                error: error instanceof Error ? error.message : error,
            })
        }

        return completed
    }

    private async resolveBaseVersion(projectId: string, baseVersionId?: string) {
        if (baseVersionId) {
            const base = await this.repo.findVersionById(baseVersionId)
            if (!base || base.projectId !== projectId || base.status !== 'completed' || !base.imageUrl) {
                throw AppError.validationError('Base version is not usable', [
                    { field: 'baseVersionId', message: 'Version not found or not completed' },
                ])
            }
            return base
        }

        const versions = await this.repo.findVersionsByProjectId(projectId)
        const latestCompleted = [...versions]
            .reverse()
            .find((v) => v.status === 'completed' && v.imageUrl)
        if (!latestCompleted) {
            throw AppError.validationError('Project has no completed version to edit')
        }
        return latestCompleted
    }
}
