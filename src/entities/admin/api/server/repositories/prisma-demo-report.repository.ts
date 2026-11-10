import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import type { DemoReportJob, IDemoReportRepository } from '../interfaces/demo-report-repository.interface'

@injectable()
export class PrismaDemoReportRepository implements IDemoReportRepository {
    create(userId: string) {
        return prisma.demo_report_job.create({
            data: { userId, status: 'processing' },
            select: { id: true },
        })
    }

    async markCompleted(id: string, fileBase64: string) {
        await prisma.demo_report_job.update({ where: { id }, data: { status: 'completed', fileBase64 } })
    }

    async markFailed(id: string, errorMessage: string) {
        await prisma.demo_report_job.update({ where: { id }, data: { status: 'failed', errorMessage } })
    }

    findForUser(id: string, userId: string): Promise<DemoReportJob | null> {
        // Scoped by userId so one user cannot read another's report.
        return prisma.demo_report_job.findFirst({
            where: { id, userId },
            select: { id: true, status: true, fileBase64: true, errorMessage: true },
        })
    }
}
