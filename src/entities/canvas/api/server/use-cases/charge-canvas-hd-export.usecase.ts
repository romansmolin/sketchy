import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { CANVAS_HD_EXPORT_COST_CREDITS } from '@/shared/config/canvas-pricing.config'

/**
 * Charges for an HD canvas export. The PNG is rendered in the browser, so this
 * is client-trust gating: the server charges, it cannot verify the render.
 */
@injectable()
export class ChargeCanvasHdExportUseCase {
    constructor(
        @inject('IEditProjectRepository') private projectRepo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
    ) {}

    async execute(userId: string, projectId: string): Promise<{ balance: number }> {
        const project = await this.projectRepo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < CANVAS_HD_EXPORT_COST_CREDITS) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const updated = await this.creditRepo.spendCredits({
            userId,
            amount: CANVAS_HD_EXPORT_COST_CREDITS,
            reason: 'Canvas HD export',
        })
        return { balance: updated.balance }
    }
}
