import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { CANVAS_SERIES_COST_PER_FORMAT_CREDITS } from '@/shared/config/canvas-pricing.config'
import type { ICanvasImageInspector } from '../interfaces/canvas-image-inspector.interface'
import type {
    CanvasSeriesRun,
    CreateCanvasSeriesRunInput,
    ICanvasSeriesRunRepository,
} from '../interfaces/canvas-series-run-repository.interface'
import { InMemoryCanvasRepository } from '../testing/in-memory-canvas.repository'
import { GenerateCreativeSeriesUseCase, type GenerateCreativeSeriesInput } from './generate-creative-series.usecase'

const USER_ID = 'user-1'
const PROJECT_ID = 'project-1'
const IMAGE_URL = 'https://bucket.s3.eu-central-1.amazonaws.com/projects/user-1/project-1/v1.png'

class InMemorySeriesRunRepository implements ICanvasSeriesRunRepository {
    runs: CanvasSeriesRun[] = []

    async findByRequestId(userId: string, requestId: string) {
        return this.runs.find((run) => run.userId === userId && run.requestId === requestId) ?? null
    }

    async createProcessing(input: CreateCanvasSeriesRunInput) {
        const existing = await this.findByRequestId(input.userId, input.requestId)
        if (existing) return { created: false, run: existing }
        const run: CanvasSeriesRun = {
            id: `run-${this.runs.length + 1}`,
            ...input,
            status: 'processing',
            canvasIds: null,
            errorMessage: null,
        }
        this.runs.push(run)
        return { created: true, run }
    }

    async markCompleted(id: string, canvasIds: string[]) {
        Object.assign(this.runs.find((run) => run.id === id)!, { status: 'completed', canvasIds })
    }

    async markFailed(id: string, errorMessage: string) {
        Object.assign(this.runs.find((run) => run.id === id)!, { status: 'failed', errorMessage })
    }
}

describe('GenerateCreativeSeriesUseCase', () => {
    let balance: number
    let canvases: InMemoryCanvasRepository
    let runs: InMemorySeriesRunRepository
    let inspect: Mock<ICanvasImageInspector['inspect']>
    let spendCredits: Mock<(input: { amount: number }) => Promise<{ balance: number }>>
    let useCase: GenerateCreativeSeriesUseCase

    const input = (overrides: Partial<GenerateCreativeSeriesInput> = {}): GenerateCreativeSeriesInput => ({
        requestId: 'req-1',
        sourceVersionId: 'v1',
        presetIds: ['instagram-post', 'instagram-story', 'linkedin-post', 'youtube-thumbnail'],
        ...overrides,
    })

    beforeEach(() => {
        balance = 100
        canvases = new InMemoryCanvasRepository()
        runs = new InMemorySeriesRunRepository()
        inspect = vi.fn<ICanvasImageInspector['inspect']>(async () => ({ width: 2400, height: 1600, edgeColor: '#336699' }))
        spendCredits = vi.fn(async ({ amount }: { amount: number }) => {
            balance -= amount
            return { balance }
        })

        const version = { id: 'v1', projectId: PROJECT_ID, status: 'completed', imageUrl: IMAGE_URL }
        const projectRepo = {
            findProjectById: vi.fn(async (id: string) => (id === PROJECT_ID ? { id, userId: USER_ID } : null)),
            findVersionById: vi.fn(async (id: string) => (id === 'v1' ? version : null)),
            findVersionsByProjectId: vi.fn(async () => [version]),
        } as unknown as IEditProjectRepository
        const creditRepo = {
            getOrCreateBalance: vi.fn(async () => ({ balance })),
            spendCredits,
        } as unknown as ICreditRepository

        useCase = new GenerateCreativeSeriesUseCase(projectRepo, creditRepo, canvases, runs, { inspect })
    })

    it('creates one canvas per format with the preset size and charges per format once', async () => {
        const result = await useCase.execute(USER_ID, PROJECT_ID, input())

        expect(result.canvases.map((canvas) => [canvas.document?.width, canvas.document?.height])).toEqual([
            [1080, 1080],
            [1080, 1920],
            [1200, 627],
            [1280, 720],
        ])
        expect(result.canvases.map((canvas) => canvas.name)).toEqual([
            'Instagram Post',
            'Instagram Story / Reel',
            'LinkedIn Post',
            'YouTube Thumbnail',
        ])
        expect(canvases.canvases).toHaveLength(4)
        expect(spendCredits).toHaveBeenCalledTimes(1)
        expect(spendCredits).toHaveBeenCalledWith(
            expect.objectContaining({ userId: USER_ID, amount: 4 * CANVAS_SERIES_COST_PER_FORMAT_CREDITS })
        )
        expect(runs.runs[0]).toMatchObject({ status: 'completed', canvasIds: result.canvases.map((c) => c.id) })
    })

    it('uses a template and the base canvas texts', async () => {
        const base = canvases.seed(PROJECT_ID, {
            version: 1,
            width: 1080,
            height: 1080,
            background: { type: 'solid', color: '#ffffff' },
            elements: [
                {
                    id: 't',
                    type: 'text',
                    x: 0,
                    y: 0,
                    width: 500,
                    height: 60,
                    rotation: 0,
                    opacity: 1,
                    text: 'Grand opening',
                    fontFamily: 'sans',
                    fontSize: 50,
                    fontWeight: 700,
                    align: 'left',
                    fill: '#111111',
                    lineHeight: 1.2,
                },
            ],
        })
        const result = await useCase.execute(
            USER_ID,
            PROJECT_ID,
            input({ presetIds: ['x-post'], templateId: 'meme-classic', baseCanvasId: base.id })
        )
        const [canvas] = result.canvases
        expect(canvas.name).toBe('Classic meme · X Post')
        const texts = canvas.document!.elements.filter((element) => element.type === 'text')
        expect(texts.map((element) => (element.type === 'text' ? element.text : null))).toContain('Grand opening')
    })

    it('never charges twice for the same requestId', async () => {
        const first = await useCase.execute(USER_ID, PROJECT_ID, input())
        const retry = await useCase.execute(USER_ID, PROJECT_ID, input())
        expect(retry.canvases.map((canvas) => canvas.id)).toEqual(first.canvases.map((canvas) => canvas.id))
        expect(canvases.canvases).toHaveLength(4)
        expect(spendCredits).toHaveBeenCalledTimes(1)
    })

    it('with insufficient credits creates nothing', async () => {
        balance = CANVAS_SERIES_COST_PER_FORMAT_CREDITS * 4 - 1
        await expect(useCase.execute(USER_ID, PROJECT_ID, input())).rejects.toMatchObject({
            message: 'Insufficient credits',
            statusCode: 400,
        })
        expect(canvases.canvases).toHaveLength(0)
        expect(runs.runs).toHaveLength(0)
    })

    it('rejects unknown formats and foreign images', async () => {
        await expect(useCase.execute(USER_ID, PROJECT_ID, input({ presetIds: ['myspace'] }))).rejects.toMatchObject({
            statusCode: 400,
        })
        await expect(useCase.execute(USER_ID, PROJECT_ID, input({ sourceVersionId: 'v9' }))).rejects.toMatchObject({
            statusCode: 404,
        })
        expect(spendCredits).not.toHaveBeenCalled()
    })

    it('does not charge when generation fails', async () => {
        inspect.mockRejectedValueOnce(new Error('S3 down'))
        await expect(useCase.execute(USER_ID, PROJECT_ID, input())).rejects.toMatchObject({ statusCode: 502 })
        expect(spendCredits).not.toHaveBeenCalled()
        expect(canvases.canvases).toHaveLength(0)
        expect(runs.runs[0].status).toBe('failed')
    })
    it('passes headline texts to template creatives', async () => {
        const result = await useCase.execute(
            USER_ID,
            PROJECT_ID,
            input({ presetIds: ['x-post'], templateId: 'thumbnail-big-title', texts: { headline: 'Big news' } })
        )
        const texts = result.canvases[0].document!.elements.filter((element) => element.type === 'text')
        expect(texts.map((element) => (element.type === 'text' ? element.text : ''))).toContain('Big news')
    })

    it('photo-only creatives fit the photo on its edge colour', async () => {
        const result = await useCase.execute(USER_ID, PROJECT_ID, input({ presetIds: ['instagram-story'] }))
        const document = result.canvases[0].document!
        expect(document.background).toEqual({ type: 'solid', color: '#336699' })
        const [image] = document.elements
        // 2400×1600 photo fitted into 1080×1920: full width, not cropped.
        expect(image).toMatchObject({ x: 0, width: 1080, height: 720 })
    })
})
