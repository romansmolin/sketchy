// Inversify decorators read design-time metadata.
import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorCode } from '@/shared/errors/error-codes'
import type { DemoReportJob, IDemoReportRepository } from '../interfaces/demo-report-repository.interface'
import { DemoReportUseCase } from './demo-report.usecase'

const INPUT = {
    email: 'demo@example.com',
    period: '2026-03-01 - 2026-03-31',
    activity: [{ id: '550e8400-e29b-41d4-a716-446655440000', index: 1, date: '2026-03-02', time: '10:00', type: 'Collage', tokens: 15, amountCents: 30, currency: 'EUR', status: 'Successful' as const, totalSpent: 15 }],
    payments: null,
}

describe('DemoReportUseCase', () => {
    let jobs: Map<string, DemoReportJob & { userId: string }>
    let useCase: DemoReportUseCase

    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        jobs = new Map()
        const repo: IDemoReportRepository = {
            create: async (userId) => {
                jobs.set('job-1', { id: 'job-1', userId, status: 'processing', fileBase64: null, errorMessage: null })
                return { id: 'job-1' }
            },
            markCompleted: async (id, fileBase64) => {
                Object.assign(jobs.get(id)!, { status: 'completed', fileBase64 })
            },
            markFailed: async (id, errorMessage) => {
                Object.assign(jobs.get(id)!, { status: 'failed', errorMessage })
            },
            findForUser: async (id, userId) => {
                const job = jobs.get(id)
                return job && job.userId === userId ? job : null
            },
        }
        useCase = new DemoReportUseCase(repo)
    })

    it('is processing right after create and serves the PDF once rendered', async () => {
        const id = await useCase.create('user-1')
        expect(await useCase.getStatus(id, 'user-1')).toMatchObject({ status: 'processing', file: null })

        await useCase.render(id, INPUT)

        const done = await useCase.getStatus(id, 'user-1')
        expect(done.status).toBe('completed')
        expect(done.file?.contentType).toBe('application/pdf')
        expect(done.file?.base64.length).toBeGreaterThan(100)
    })

    it('hides another user\'s report and records a failed render', async () => {
        const id = await useCase.create('user-1')

        await expect(useCase.getStatus(id, 'user-2')).rejects.toMatchObject({ code: ErrorCode.NOT_FOUND })

        // An over-long cell value is fine; a null input makes the renderer throw.
        await useCase.render(id, null as never)
        expect(await useCase.getStatus(id, 'user-1')).toMatchObject({ status: 'failed', file: null })
    })
})
