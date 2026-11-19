import { inject, injectable } from 'inversify'
import { Prisma } from '@prisma/client'
import type { ICreditRepository } from '../interfaces/credit-repository.interface'
import type { CreditTransaction } from '../../../model/types'

const DEFAULT_CURRENCY = 'EUR'

export type WalletSummary = {
    balance: number
    currency: string
    totalPurchased: number
    totalSpent: number
    pendingCredits: number
}

export type WalletResponse = {
    wallet: WalletSummary
    transactions: CreditTransaction[]
    total: number
}

@injectable()
export class GetWalletUseCase {
    constructor(@inject('ICreditRepository') private creditRepo: ICreditRepository) {}

    async execute(userId: string, limit?: number): Promise<WalletResponse> {
        const credits = await this.creditRepo.getOrCreateBalance(userId)
        const transactions = await this.creditRepo.getTransactions(userId, limit)

        const summary = transactions.reduce<WalletSummary>(
            (acc, tx) => {
                if (tx.type === 'grant' && tx.status === 'SUCCESSFUL') {
                    acc.totalPurchased = new Prisma.Decimal(acc.totalPurchased).plus(tx.amount).toNumber()
                }

                if (tx.type === 'grant' && tx.status === 'PENDING') {
                    acc.pendingCredits = new Prisma.Decimal(acc.pendingCredits).plus(tx.amount).toNumber()
                }

                if (tx.type === 'spend' && tx.status === 'SUCCESSFUL') {
                    acc.totalSpent = new Prisma.Decimal(acc.totalSpent).plus(Math.abs(tx.amount)).toNumber()
                }

                return acc
            },
            {
                balance: credits.balance,
                currency: DEFAULT_CURRENCY,
                totalPurchased: 0,
                totalSpent: 0,
                pendingCredits: 0,
            },
        )

        summary.balance = credits.balance

        return {
            wallet: summary,
            transactions,
            total: transactions.length,
        }
    }
}
