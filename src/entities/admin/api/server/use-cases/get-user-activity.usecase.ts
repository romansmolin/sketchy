import { inject, injectable } from 'inversify'
import { AppError } from '@/shared/errors/app-error'
import { groupGenerationsIntoBatches } from '../../../model/group-generations'
import type { IAdminRepository } from '../interfaces/admin-repository.interface'
import { renderUserReportPdf } from '../lib/render-admin-pdf'

@injectable()
export class GetUserActivityUseCase {
    constructor(@inject('IAdminRepository') private adminRepo: IAdminRepository) {}

    async execute(email: string) {
        const activity = await this.adminRepo.findUserActivity(email)
        if (!activity) throw AppError.notFoundError('User not found')

        return {
            user: activity.user,
            batches: groupGenerationsIntoBatches(activity.generations),
            purchases: activity.purchases,
        }
    }

    async createReportPdf(email: string) {
        const base64 = await renderUserReportPdf(await this.execute(email))
        return { file: { contentType: 'application/pdf', base64 } }
    }
}
