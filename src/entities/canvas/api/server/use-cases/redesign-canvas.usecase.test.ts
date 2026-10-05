import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { AI_UNAVAILABLE_MESSAGE } from '@/shared/lib/ai/gemini/gemini-errors'
import { CANVAS_AI_REDESIGN_COST_CREDITS } from '@/shared/config/canvas-pricing.config'
import type { CanvasDocument } from '../../../model/types'
import type { CanvasRedesignVariant } from '../../../model/redesign/types'
import type { ICanvasRedesignProvider } from '../interfaces/canvas-redesign-provider.interface'
import type {
    CanvasRedesignRun,
    CreateCanvasRedesignRunInput,
    ICanvasRedesignRunRepository,
} from '../interfaces/canvas-redesign-run-repository.interface'
import { RedesignCanvasUseCase, type RedesignCanvasInput } from './redesign-canvas.usecase'

const USER_ID = 'user-1'
const PROJECT_ID = 'project-1'
const IMAGE_URL = 'https://bucket.s3.eu-central-1.amazonaws.com/projects/user-1/project-1/v1.png'

const sourceDocument: CanvasDocument = {
    version: 1,
    width: 800,
    height: 800,
    background: { type: 'solid', color: '#ffffff' },
    elements: [
        {
            id: 'img',
            type: 'image',
            x: 0,
            y: 0,
            width: 800,
            height: 800,
            rotation: 0,
            opacity: 1,
            src: IMAGE_URL,
            source: { kind: 'project-version', versionId: 'v1' },
            naturalWidth: 1024,
            naturalHeight: 1024,
        },
        {
            id: 'title',
            type: 'text',
            x: 40,
            y: 600,
            width: 700,
            height: 58,
            rotation: 0,
            opacity: 1,
            text: 'New drop',
            fontFamily: 'sans',
            fontSize: 48,
            fontWeight: 700,
            align: 'left',
            fill: '#111111',
            lineHeight: 1.2,
        },
    ],
}

const validRawVariant = (title: string) => ({
    title,
    background: { type: 'solid', color: '#101010' },
    elements: [
        { id: 'img', type: 'image', x: 100, y: 100, width: 600, height: 600 },
        {
            id: 'title',
            type: 'text',
            x: 60,
            y: 40,
            width: 680,
            height: 80,
            text: 'New drop',
            fontFamily: 'serif',
            fontSize: 64,
            fontWeight: 700,
            align: 'center',
            fill: '#ffffff',
        },
    ],
})

const invalidRawVariant = { title: 'Broken', elements: [{ id: 'x', type: 'circle', x: 0, y: 0, width: 1, height: 1 }] }

class InMemoryRunRepository implements ICanvasRedesignRunRepository {
    runs: CanvasRedesignRun[] = []

    async findByRequestId(userId: string, requestId: string) {
        return this.runs.find((run) => run.userId === userId && run.requestId === requestId) ?? null
    }

    async createProcessing(input: CreateCanvasRedesignRunInput) {
        const existing = await this.findByRequestId(input.userId, input.requestId)
        if (existing) return { created: false, run: existing }
        const run: CanvasRedesignRun = {
            id: `run-${this.runs.length + 1}`,
            userId: input.userId,
            projectId: input.projectId,
            requestId: input.requestId,
            status: 'processing',
            costCredits: input.costCredits,
            variants: null,
            errorMessage: null,
        }
        this.runs.push(run)
        return { created: true, run }
    }

    async markCompleted(id: string, variants: CanvasRedesignVariant[]) {
        Object.assign(this.runs.find((run) => run.id === id)!, { status: 'completed', variants })
    }

    async markFailed(id: string, errorMessage: string) {
        Object.assign(this.runs.find((run) => run.id === id)!, { status: 'failed', errorMessage })
    }
}

describe('RedesignCanvasUseCase', () => {
    let balance: number
    let runs: InMemoryRunRepository
    let generate: Mock<ICanvasRedesignProvider['generate']>
    let spendCredits: Mock<(input: { amount: number }) => Promise<{ balance: number }>>
    let useCase: RedesignCanvasUseCase

    const input = (overrides: Partial<RedesignCanvasInput> = {}): RedesignCanvasInput => ({
        requestId: 'req-1',
        document: sourceDocument,
        instruction: 'Make it more premium',
        preview: Buffer.from('png'),
        ...overrides,
    })

    beforeEach(() => {
        balance = 100
        runs = new InMemoryRunRepository()
        generate = vi.fn<ICanvasRedesignProvider['generate']>(async () => ({ variants: [validRawVariant('A'), validRawVariant('B'), validRawVariant('C')] }))
        spendCredits = vi.fn(async ({ amount }: { amount: number }) => {
            balance -= amount
            return { balance }
        })

        const projectRepo = {
            findProjectById: vi.fn(async (id: string) => (id === PROJECT_ID ? { id, userId: USER_ID } : null)),
            findVersionsByProjectId: vi.fn(async () => [{ id: 'v1', imageUrl: IMAGE_URL }]),
        } as unknown as IEditProjectRepository
        const creditRepo = {
            getOrCreateBalance: vi.fn(async () => ({ balance })),
            spendCredits,
        } as unknown as ICreditRepository
        const provider: ICanvasRedesignProvider = { generate }

        useCase = new RedesignCanvasUseCase(projectRepo, creditRepo, runs, provider)
    })

    it('returns three validated variants and charges the configured cost once', async () => {
        const result = await useCase.execute(USER_ID, PROJECT_ID, input())

        expect(result.variants).toHaveLength(3)
        expect(result.variants.map((variant) => variant.title)).toEqual(['A', 'B', 'C'])
        expect(result.variants[0].document.elements[0]).toMatchObject({ src: IMAGE_URL })
        expect(spendCredits).toHaveBeenCalledTimes(1)
        expect(spendCredits).toHaveBeenCalledWith(
            expect.objectContaining({ userId: USER_ID, amount: CANVAS_AI_REDESIGN_COST_CREDITS })
        )
        expect(runs.runs[0].status).toBe('completed')
        expect(generate).toHaveBeenCalledWith(
            expect.objectContaining({ instruction: 'Make it more premium', variantCount: 3 })
        )
    })

    it('returns at most three variants when the AI returns more', async () => {
        generate.mockResolvedValueOnce({ variants: ['A', 'B', 'C', 'D'].map(validRawVariant) })
        const result = await useCase.execute(USER_ID, PROJECT_ID, input())
        expect(result.variants).toHaveLength(3)
    })

    it('succeeds with two valid variants and charges full price', async () => {
        generate.mockResolvedValueOnce({ variants: [validRawVariant('A'), invalidRawVariant, validRawVariant('C')] })
        const result = await useCase.execute(USER_ID, PROJECT_ID, input())
        expect(result.variants.map((variant) => variant.title)).toEqual(['A', 'C'])
        expect(spendCredits).toHaveBeenCalledTimes(1)
    })

    it('fails without charging when fewer than two variants are valid', async () => {
        generate.mockResolvedValueOnce({ variants: [validRawVariant('A'), invalidRawVariant, invalidRawVariant] })
        await expect(useCase.execute(USER_ID, PROJECT_ID, input())).rejects.toMatchObject({ statusCode: 502 })
        expect(spendCredits).not.toHaveBeenCalled()
        expect(runs.runs[0].status).toBe('failed')
    })

    it('fails without charging when the AI request fails', async () => {
        generate.mockRejectedValueOnce(new Error('upstream timeout'))
        await expect(useCase.execute(USER_ID, PROJECT_ID, input())).rejects.toMatchObject({ statusCode: 502 })
        expect(spendCredits).not.toHaveBeenCalled()
        expect(runs.runs[0].status).toBe('failed')
    })

    it('says the AI is overloaded when it is, without charging', async () => {
        generate.mockRejectedValueOnce(new AppError(AI_UNAVAILABLE_MESSAGE, ErrorCode.AI_UNAVAILABLE, 503))
        await expect(useCase.execute(USER_ID, PROJECT_ID, input())).rejects.toMatchObject({
            statusCode: 503,
            message: AI_UNAVAILABLE_MESSAGE,
        })
        expect(spendCredits).not.toHaveBeenCalled()
        expect(runs.runs[0]).toMatchObject({ status: 'failed', errorMessage: AI_UNAVAILABLE_MESSAGE })
    })

    it('rejects insufficient credits before calling the AI', async () => {
        balance = CANVAS_AI_REDESIGN_COST_CREDITS - 1
        const error = await useCase.execute(USER_ID, PROJECT_ID, input()).catch((caught: unknown) => caught)
        expect(error).toBeInstanceOf(AppError)
        expect(error).toMatchObject({ statusCode: 400, message: 'Insufficient credits' })
        expect(generate).not.toHaveBeenCalled()
        expect(runs.runs).toHaveLength(0)
    })

    it('does not charge twice for a repeated request id', async () => {
        const first = await useCase.execute(USER_ID, PROJECT_ID, input())
        const second = await useCase.execute(USER_ID, PROJECT_ID, input())

        expect(second).toEqual(first)
        expect(generate).toHaveBeenCalledTimes(1)
        expect(spendCredits).toHaveBeenCalledTimes(1)
    })

    it('reports a request that is still processing as a conflict', async () => {
        await runs.createProcessing({
            userId: USER_ID,
            projectId: PROJECT_ID,
            requestId: 'req-1',
            instruction: null,
            costCredits: CANVAS_AI_REDESIGN_COST_CREDITS,
        })
        await expect(useCase.execute(USER_ID, PROJECT_ID, input())).rejects.toMatchObject({ statusCode: 409 })
        expect(generate).not.toHaveBeenCalled()
    })

    it('treats another user’s project as not found', async () => {
        await expect(useCase.execute('intruder', PROJECT_ID, input())).rejects.toMatchObject({ statusCode: 404 })
        expect(generate).not.toHaveBeenCalled()
    })

    it('rejects a source document with a foreign image', async () => {
        const foreign: CanvasDocument = {
            ...sourceDocument,
            elements: [{ ...sourceDocument.elements[0], src: 'https://evil.example.com/x.png' } as CanvasDocument['elements'][number]],
        }
        await expect(useCase.execute(USER_ID, PROJECT_ID, input({ document: foreign }))).rejects.toMatchObject({
            statusCode: 400,
        })
        expect(generate).not.toHaveBeenCalled()
    })
})
