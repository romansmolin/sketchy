import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import {
    CANVAS_MAX_CANVASES_PER_PROJECT,
    CANVAS_SERIES_COST_PER_FORMAT_CREDITS,
} from '@/shared/config/canvas-pricing.config'
import { parseCanvasDocument } from '../../../model/canvas-document.schema'
import { getCanvasPreset, type CanvasPreset } from '../../../model/canvas-presets'
import { createCreativeVariants } from '../../../model/create-creative-variants'
import { getCanvasTemplate } from '../../../model/templates/built-in-templates'
import type { CanvasTemplate } from '../../../model/templates/types'
import type { CanvasDocument } from '../../../model/types'
import type { ICanvasImageInspector } from '../interfaces/canvas-image-inspector.interface'
import type { ICanvasRepository } from '../interfaces/canvas-repository.interface'
import type { CanvasSeriesRun, ICanvasSeriesRunRepository } from '../interfaces/canvas-series-run-repository.interface'
import { assertProjectOwner, toCanvasSummary, type ProjectCanvasSummary } from '../lib/project-canvas-access'
import { validateCanvasDocument } from '../lib/validate-canvas-document'

export interface GenerateCreativeSeriesInput {
    /** Client-generated idempotency key: one per paid attempt, reused only for retries of that attempt. */
    requestId: string
    sourceVersionId: string
    presetIds: string[]
    templateId?: string | null
    baseCanvasId?: string | null
    /** Slot texts for template creatives. */
    texts?: { headline?: string; subtitle?: string; cta?: string }
}

export interface GenerateCreativeSeriesResult {
    runId: string
    /** The new canvases, in the requested format order. */
    canvases: ProjectCanvasSummary[]
}

const LOG_PREFIX = '[GenerateCreativeSeriesUseCase]'
const FAILED_MESSAGE = 'Could not create the series. You were not charged.'

const generationError = (message: string) => new AppError(message, ErrorCode.INTERNAL_ERROR, 502)

/**
 * Paid, deterministic creative series: one project image → one new canvas per format (optionally
 * through a template). Charged once per requestId (CANVAS_SERIES_COST_PER_FORMAT_CREDITS × formats),
 * only after every canvas is stored.
 */
@injectable()
export class GenerateCreativeSeriesUseCase {
    constructor(
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('ICanvasRepository') private canvasRepo: ICanvasRepository,
        @inject('ICanvasSeriesRunRepository') private runRepo: ICanvasSeriesRunRepository,
        @inject('ICanvasImageInspector') private imageInspector: ICanvasImageInspector,
    ) {}

    async execute(
        userId: string,
        projectId: string,
        input: GenerateCreativeSeriesInput,
    ): Promise<GenerateCreativeSeriesResult> {
        await assertProjectOwner(this.projectRepo, userId, projectId)

        const presets = this.resolvePresets(input.presetIds)
        const template = this.resolveTemplate(input.templateId)

        const existing = await this.runRepo.findByRequestId(userId, input.requestId)
        if (existing) return this.resolveExisting(existing, projectId)

        const source = await this.projectRepo.findVersionById(input.sourceVersionId)
        if (!source || source.projectId !== projectId || source.status !== 'completed' || !source.imageUrl) {
            throw AppError.notFoundError('Image not found')
        }
        const baseDocument = await this.loadBaseDocument(projectId, input.baseCanvasId)

        const count = await this.canvasRepo.countByProjectId(projectId)
        if (count + presets.length > CANVAS_MAX_CANVASES_PER_PROJECT) {
            throw AppError.validationError(
                `A project can have at most ${CANVAS_MAX_CANVASES_PER_PROJECT} canvases. Delete some first.`,
            )
        }

        const cost = presets.length * CANVAS_SERIES_COST_PER_FORMAT_CREDITS
        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < cost) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const { created, run } = await this.runRepo.createProcessing({
            userId,
            projectId,
            requestId: input.requestId,
            presetIds: presets.map((preset) => preset.id),
            templateId: template?.id ?? null,
            costCredits: cost,
        })
        // Lost a race against a concurrent submit of the same attempt.
        if (!created) return this.resolveExisting(run, projectId)

        let canvases: ProjectCanvasSummary[]
        try {
            const photo = await this.imageInspector.inspect(source.imageUrl)
            const variants = createCreativeVariants({
                presets,
                template,
                baseDocument,
                texts: input.texts,
                backgroundColor: photo.edgeColor,
                sourceImage: {
                    src: source.imageUrl,
                    source: { kind: 'project-version', versionId: source.id },
                    naturalWidth: photo.width,
                    naturalHeight: photo.height,
                },
            })
            const inputs = []
            for (const variant of variants) {
                inputs.push({
                    name: variant.name,
                    document: await validateCanvasDocument(this.projectRepo, projectId, variant.document),
                })
            }
            canvases = (await this.canvasRepo.createMany(projectId, inputs)).map(toCanvasSummary)
        } catch (error) {
            console.error(`${LOG_PREFIX} generation failed`, {
                runId: run.id,
                projectId,
                userId,
                error: error instanceof Error ? error.message : error,
            })
            await this.runRepo.markFailed(run.id, FAILED_MESSAGE)
            throw generationError(FAILED_MESSAGE)
        }

        // Completed before charging: a retry after this point returns the stored result, never a second charge.
        await this.runRepo.markCompleted(
            run.id,
            canvases.map((canvas) => canvas.id),
        )

        // Deduct only after a delivered result; bookkeeping failures must not rewind it.
        try {
            await this.creditRepo.spendCredits({ userId, amount: cost, reason: 'Canvas creative series' })
        } catch (error) {
            console.error(`${LOG_PREFIX} credit bookkeeping failed after success`, {
                runId: run.id,
                projectId,
                userId,
                error: error instanceof Error ? error.message : error,
            })
        }

        return { runId: run.id, canvases }
    }

    private resolvePresets(presetIds: string[]): CanvasPreset[] {
        const presets: CanvasPreset[] = []
        for (const id of new Set(presetIds)) {
            const preset = getCanvasPreset(id)
            if (!preset) throw AppError.validationError(`Unknown format: ${id}`)
            presets.push(preset)
        }
        if (presets.length === 0) throw AppError.validationError('Choose at least one format')
        return presets
    }

    private resolveTemplate(templateId: string | null | undefined): CanvasTemplate | null {
        if (!templateId) return null
        const template = getCanvasTemplate(templateId)
        if (!template) throw AppError.validationError('Unknown template')
        return template
    }

    private async loadBaseDocument(projectId: string, canvasId: string | null | undefined): Promise<CanvasDocument | null> {
        if (!canvasId) return null
        const canvas = await this.canvasRepo.findById(projectId, canvasId)
        if (!canvas) throw AppError.notFoundError('Canvas not found')
        return parseCanvasDocument(canvas.document)
    }

    private async resolveExisting(run: CanvasSeriesRun, projectId: string): Promise<GenerateCreativeSeriesResult> {
        if (run.projectId !== projectId) throw AppError.notFoundError('Series not found')
        if (run.status === 'processing') throw AppError.conflictError('Series already in progress')
        if (run.status === 'failed' || !run.canvasIds) throw generationError(run.errorMessage ?? FAILED_MESSAGE)

        // Canvases the user deleted since are simply no longer part of the result.
        const byId = new Map((await this.canvasRepo.listByProjectId(projectId)).map((canvas) => [canvas.id, canvas]))
        const canvases = run.canvasIds.flatMap((id) => {
            const canvas = byId.get(id)
            return canvas ? [toCanvasSummary(canvas)] : []
        })
        return { runId: run.id, canvases }
    }
}
