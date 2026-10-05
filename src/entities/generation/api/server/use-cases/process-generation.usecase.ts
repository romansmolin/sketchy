import { injectable, inject } from 'inversify'
import type { IGenerationRepository } from '../interfaces/generation-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { ImageProcessor } from '@/shared/lib/storage/image-processor'
import type { GenerationStyle } from '../../../model/types'
import type { IGeminiAiService } from '@/shared/lib/ai/gemini/gemini-ai.interface'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import {
    DEFAULT_STYLE_COST,
    getGenerationStyle,
} from '@/shared/config/generation-styles'
import { applyStylePostProcess } from '@/shared/lib/ai/style-post-process'
import { toAiError } from '@/shared/lib/ai/gemini/gemini-errors'

export interface ProcessGenerationInput {
    userId: string
    fileBuffer: Buffer
    filename: string
    style: GenerationStyle
    mimeType: string
}

@injectable()
export class ProcessGenerationUseCase {
    constructor(
        @inject('IGenerationRepository') private generationRepo: IGenerationRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('IGeminiAiService') private geminiAiService: IGeminiAiService,
    ) {}

    async execute(
        input: ProcessGenerationInput,
    ): Promise<{ id: string; success: boolean; error?: string }> {
        const { userId, fileBuffer, filename, style, mimeType } = input

        const styleDef = getGenerationStyle(style)
        if (!styleDef) {
            throw AppError.validationError('Unknown style', [
                { field: 'style', message: `Unsupported style: ${style}` },
            ])
        }
        const cost = styleDef.costCredits ?? DEFAULT_STYLE_COST

        // 1. Validate image
        const validation = await ImageProcessor.validateImage(fileBuffer)

        if (!validation.valid) {
            throw AppError.validationError('Invalid image', [
                { field: 'file', message: validation.error || 'Invalid image' },
            ])
        }

        // 2. Get/create user credits
        const credits = await this.creditRepo.getOrCreateBalance(userId)

        if (credits.balance < cost)
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)

        // 4. Create generation record
        const generation = await this.generationRepo.create({
            userId,
            style,
            costCredits: cost,
        })

        // 5. Save input image
        const extension = this.getExtension(filename)

        const inputUrl = await LocalStorage.saveInput(userId, generation.id, fileBuffer, extension)

        await this.generationRepo.update(generation.id, {
            inputImageUrl: inputUrl,
        })

        // 6-8. Process image via Gemini, save output, mark completed.
        // On any failure, mark the generation as failed (so it does not hang in
        // `processing`) and rethrow without deducting credits.
        try {
            const outputDataUrl = await this.geminiAiService.generateImage({
                prompt: styleDef.prompt,
                imageBuffer: fileBuffer,
                mimeType,
            })

            const parsed = this.parseDataUrl(outputDataUrl)

            let outputBuffer = parsed.buffer
            let outputExtension = parsed.extension
            if (styleDef.postProcess) {
                outputBuffer = await applyStylePostProcess(
                    styleDef.postProcess,
                    outputBuffer,
                )
                outputExtension = '.png'
            }

            const outputUrl = await LocalStorage.saveOutput(
                userId,
                generation.id,
                outputBuffer,
                outputExtension,
            )

            await this.generationRepo.update(generation.id, {
                status: 'completed',
                outputImageUrl: outputUrl,
            })
        } catch (error) {
            console.error('[ProcessGenerationUseCase] generation failed', {
                generationId: generation.id,
                userId,
                style,
                message: error instanceof Error ? error.message : error,
            })
            // The gallery shows this message; never store a raw provider/infra error.
            const userError = toAiError(error)
            await this.generationRepo.update(generation.id, {
                status: 'failed',
                errorMessage: userError.message,
            })
            throw userError
        }

        // 9. Deduct credits and log transaction
        if (cost > 0) {
            const newBalance = credits.balance - cost
            await this.creditRepo.updateBalance(userId, newBalance)
            await this.creditRepo.createTransaction({
                userId,
                type: 'spend',
                amount: -cost,
                status: 'SUCCESSFUL',
                reason: `${style} style transformation`,
                generationId: generation.id,
            })
        } else {
            // Log free generation transaction
            await this.creditRepo.createTransaction({
                userId,
                type: 'spend',
                amount: 0,
                status: 'SUCCESSFUL',
                reason: `Free ${style} style transformation`,
                generationId: generation.id,
            })
        }

        return { id: generation.id, success: true }
    }

    private getExtension(filename: string): string {
        const ext = filename.split('.').pop()?.toLowerCase()
        if (ext === 'jpg') return '.jpeg'
        if (ext === 'jpeg') return '.jpeg'
        if (ext === 'png') return '.png'
        if (ext === 'webp') return '.webp'
        return '.png' // default
    }

    private parseDataUrl(dataUrl: string): { buffer: Buffer; extension: string } {
        const match = /^data:(.+);base64,(.+)$/.exec(dataUrl)
        if (!match) {
            throw AppError.internalError('Invalid image data from AI response')
        }

        const mimeType = match[1]
        const base64Data = match[2]
        const buffer = Buffer.from(base64Data, 'base64')
        const extension = this.getExtensionFromMimeType(mimeType)

        return { buffer, extension }
    }

    private getExtensionFromMimeType(mimeType: string): string {
        if (mimeType === 'image/jpg') return '.jpeg'
        if (mimeType === 'image/jpeg') return '.jpeg'
        if (mimeType === 'image/png') return '.png'
        if (mimeType === 'image/webp') return '.webp'
        return '.png'
    }
}
