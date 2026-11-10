import { inject, injectable } from 'inversify'
import { AppError } from '@/shared/errors/app-error'
import type { IDemoReportRepository } from '../interfaces/demo-report-repository.interface'
import { renderDemoReportPdf, type DemoReportInput } from '../lib/render-demo-pdf'

@injectable()
export class DemoReportUseCase {
    constructor(@inject('IDemoReportRepository') private repo: IDemoReportRepository) {}

    /** Registers the job; rendering happens separately in `render` so the request can return at once. */
    async create(userId: string): Promise<string> {
        return (await this.repo.create(userId)).id
    }

    /** Never throws: a failure is stored on the job so the polling client can show it. */
    async render(id: string, input: DemoReportInput): Promise<void> {
        try {
            await this.repo.markCompleted(id, await renderDemoReportPdf(input))
        } catch (error) {
            console.error('[DemoReport] render failed', error)
            await this.repo.markFailed(id, 'Could not generate the report').catch(() => {})
        }
    }

    async getStatus(id: string, userId: string) {
        const job = await this.repo.findForUser(id, userId)
        if (!job) throw AppError.notFoundError('Report not found')

        return {
            status: job.status,
            error: job.errorMessage,
            file:
                job.status === 'completed' && job.fileBase64
                    ? { contentType: 'application/pdf', base64: job.fileBase64 }
                    : null,
        }
    }
}
