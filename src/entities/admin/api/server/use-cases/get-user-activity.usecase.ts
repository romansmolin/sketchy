import { inject, injectable } from 'inversify'
import { AppError } from '@/shared/errors/app-error'
import { groupGenerationsIntoBatches } from '../../../model/group-generations'
import type { IAdminRepository } from '../interfaces/admin-repository.interface'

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
}
