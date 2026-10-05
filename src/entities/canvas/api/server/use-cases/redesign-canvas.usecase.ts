import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { toAiError } from '@/shared/lib/ai/gemini/gemini-errors'
import {
    CANVAS_AI_REDESIGN_COST_CREDITS,
    CANVAS_AI_REDESIGN_MIN_VARIANTS,
    CANVAS_AI_REDESIGN_VARIANT_COUNT,
} from '@/shared/config/canvas-pricing.config'
import { canvasDocumentSchema } from '../../../model/canvas-document.schema'
import { normalizeRedesignVariant } from '../../../model/redesign/normalize-redesign-variant'
import type { CanvasRedesignVariant } from '../../../model/redesign/types'
import { summarizeCanvasDocument } from '../../../model/summarize-canvas-document'
import type { CanvasDocument } from '../../../model/types'
import type { ICanvasRedesignProvider } from '../interfaces/canvas-redesign-provider.interface'
import type {
    CanvasRedesignRun,
    ICanvasRedesignRunRepository,
} from '../interfaces/canvas-redesign-run-repository.interface'
import { assertCanvasImagesBelongToProject } from '../lib/assert-canvas-images'
import { CANVAS_MAX_DOCUMENT_BYTES } from '../lib/validate-canvas-document'

export interface RedesignCanvasInput {
    /** Client-generated idempotency key: one per paid attempt, reused only for retries of that attempt. */
    requestId: string
    /** Current canvas as the client sees it (validated here). */
    document: unknown
    instruction: string | null | undefined
    /** PNG render of `document`. */
    preview: Buffer
}

export interface RedesignCanvasResult {
    runId: string
    variants: CanvasRedesignVariant[]
}

const LOG_PREFIX = '[RedesignCanvasUseCase]'
const AI_FAILED_MESSAGE = 'AI redesign failed. You were not charged.'
const NOT_ENOUGH_VARIANTS_MESSAGE = 'Could not create enough valid designs. You were not charged.'

const aiError = (message: string) => new AppError(message, ErrorCode.INTERNAL_ERROR, 502)

/**
 * Paid AI redesign: one provider call proposes several layouts for the current
 * canvas; each is validated/normalized against the source document. Charged
 * once per requestId, only when at least CANVAS_AI_REDESIGN_MIN_VARIANTS are valid.
 * Never writes the project's canvas — the client applies a chosen variant.
 */
@injectable()
export class RedesignCanvasUseCase {
    constructor(
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('ICanvasRedesignRunRepository') private runRepo: ICanvasRedesignRunRepository,
        @inject('ICanvasRedesignProvider') private provider: ICanvasRedesignProvider,
    ) {}

    async execute(userId: string, projectId: string, input: RedesignCanvasInput): Promise<RedesignCanvasResult> {
        const project = await this.projectRepo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const source = await this.validateSource(projectId, input.document)
        const instruction = input.instruction?.trim() || null

        const existing = await this.runRepo.findByRequestId(userId, input.requestId)
        if (existing) return this.resolveExisting(existing, projectId)

        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < CANVAS_AI_REDESIGN_COST_CREDITS) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const { created, run } = await this.runRepo.createProcessing({
            userId,
            projectId,
            requestId: input.requestId,
            instruction,
            costCredits: CANVAS_AI_REDESIGN_COST_CREDITS,
        })
        // Lost a race against a concurrent submit of the same attempt.
        if (!created) return this.resolveExisting(run, projectId)

        let rawVariants: unknown[]
        try {
            const response = await this.provider.generate({
                context: summarizeCanvasDocument(source),
                preview: { buffer: input.preview, mimeType: 'image/png' },
                instruction,
                variantCount: CANVAS_AI_REDESIGN_VARIANT_COUNT,
            })
            rawVariants = response.variants
        } catch (error) {
            console.error(`${LOG_PREFIX} provider failed`, {
                runId: run.id,
                projectId,
                userId,
                error: error instanceof Error ? error.message : error,
            })
            // An overloaded AI says so (try again later); any other failure stays generic.
            const failure = toAiError(error)
            const userError = failure.code === ErrorCode.AI_UNAVAILABLE ? failure : aiError(AI_FAILED_MESSAGE)
            await this.runRepo.markFailed(run.id, userError.message)
            throw userError
        }

        const variants = this.normalizeVariants(rawVariants, source, instruction, run.id)
        if (variants.length < CANVAS_AI_REDESIGN_MIN_VARIANTS) {
            await this.runRepo.markFailed(run.id, NOT_ENOUGH_VARIANTS_MESSAGE)
            throw aiError(NOT_ENOUGH_VARIANTS_MESSAGE)
        }

        // Completed before charging: a retry after this point returns the stored result, never a second charge.
        await this.runRepo.markCompleted(run.id, variants)

        // Deduct only after a delivered result; bookkeeping failures must not rewind it.
        try {
            await this.creditRepo.spendCredits({
                userId,
                amount: CANVAS_AI_REDESIGN_COST_CREDITS,
                reason: 'Canvas AI redesign',
            })
        } catch (error) {
            console.error(`${LOG_PREFIX} credit bookkeeping failed after success`, {
                runId: run.id,
                projectId,
                userId,
                error: error instanceof Error ? error.message : error,
            })
        }

        return { runId: run.id, variants }
    }

    private async validateSource(projectId: string, input: unknown): Promise<CanvasDocument> {
        const parsed = canvasDocumentSchema.safeParse(input)
        if (!parsed.success) {
            throw AppError.validationError(parsed.error.issues[0]?.message ?? 'Invalid canvas document')
        }
        const document = parsed.data
        const bytes = new TextEncoder().encode(JSON.stringify(document)).byteLength
        if (bytes > CANVAS_MAX_DOCUMENT_BYTES) {
            throw AppError.validationError('Canvas document is too large')
        }
        await assertCanvasImagesBelongToProject(this.projectRepo, projectId, document)
        return document
    }

    private resolveExisting(run: CanvasRedesignRun, projectId: string): RedesignCanvasResult {
        if (run.projectId !== projectId) throw AppError.notFoundError('Redesign not found')
        if (run.status === 'completed' && run.variants) return { runId: run.id, variants: run.variants }
        if (run.status === 'processing') throw AppError.conflictError('Redesign already in progress')
        throw aiError(run.errorMessage ?? AI_FAILED_MESSAGE)
    }

    private normalizeVariants(
        rawVariants: unknown[],
        source: CanvasDocument,
        instruction: string | null,
        runId: string,
    ): CanvasRedesignVariant[] {
        const variants: CanvasRedesignVariant[] = []
        rawVariants.forEach((raw, index) => {
            if (variants.length >= CANVAS_AI_REDESIGN_VARIANT_COUNT) return
            const result = normalizeRedesignVariant(raw, source, { instruction, index: variants.length })
            if (!result.ok) {
                console.warn(`${LOG_PREFIX} variant rejected`, { runId, index, reason: result.reason })
                return
            }
            variants.push({
                id: `${runId}-${variants.length + 1}`,
                title: result.title,
                description: result.description,
                document: result.document,
            })
        })
        return variants
    }
}
