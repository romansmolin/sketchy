import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { AI_FAILED_MESSAGE, AI_UNAVAILABLE_MESSAGE } from '@/shared/lib/ai/gemini/gemini-errors'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { IImageEditProvider } from '../interfaces/image-edit-provider.interface'
import { ApplyEditUseCase } from './apply-edit.usecase'

const USER_ID = 'user-1'
const PROJECT_ID = 'project-1'
const BASE = { id: 'v1', projectId: PROJECT_ID, status: 'completed', imageUrl: 'https://bucket.s3/v1.png' }

describe('ApplyEditUseCase failures', () => {
    let editImage: Mock<IImageEditProvider['editImage']>
    let updateVersion: Mock
    let spendCredits: Mock
    let useCase: ApplyEditUseCase

    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response(Buffer.from('png'), { headers: { 'content-type': 'image/png' } }))
        )
        editImage = vi.fn<IImageEditProvider['editImage']>()
        updateVersion = vi.fn(async (id: string, input: object) => ({ id, ...input }))
        spendCredits = vi.fn()

        const repo = {
            findProjectById: vi.fn(async () => ({ id: PROJECT_ID, userId: USER_ID })),
            findVersionsByProjectId: vi.fn(async () => [BASE]),
            findVersionById: vi.fn(async () => BASE),
            createVersion: vi.fn(async () => ({ id: 'v2', projectId: PROJECT_ID, status: 'processing' })),
            updateVersion,
        } as unknown as IEditProjectRepository
        const creditRepo = {
            getOrCreateBalance: vi.fn(async () => ({ balance: 100 })),
            spendCredits,
        } as unknown as ICreditRepository

        useCase = new ApplyEditUseCase(repo, creditRepo, { editImage })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('stores the overloaded message on the failed version and charges nothing', async () => {
        editImage.mockRejectedValueOnce(new AppError(AI_UNAVAILABLE_MESSAGE, ErrorCode.AI_UNAVAILABLE, 503))

        await expect(useCase.execute(USER_ID, PROJECT_ID, { prompt: 'brighter' })).rejects.toMatchObject({
            statusCode: 503,
        })

        expect(updateVersion).toHaveBeenCalledWith('v2', { status: 'failed', errorMessage: AI_UNAVAILABLE_MESSAGE })
        expect(spendCredits).not.toHaveBeenCalled()
    })

    it('never stores a raw error on the version', async () => {
        editImage.mockRejectedValueOnce(new Error('{"error":{"code":500,"status":"INTERNAL"}}'))

        await expect(useCase.execute(USER_ID, PROJECT_ID, { prompt: 'brighter' })).rejects.toBeInstanceOf(AppError)

        expect(updateVersion).toHaveBeenCalledWith('v2', { status: 'failed', errorMessage: AI_FAILED_MESSAGE })
        expect(spendCredits).not.toHaveBeenCalled()
    })
})
