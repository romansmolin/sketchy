import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import { ICreditRepository } from '../interfaces/credit-repository.interface'
import type {
    UserCredits,
    CreditTransaction,
    CreateTransactionInput,
    SpendCreditsInput,
} from '../../../model/types'

@injectable()
export class PrismaCreditRepository implements ICreditRepository {
    async getOrCreateBalance(userId: string): Promise<UserCredits> {
        let credits = await prisma.user_credits.findUnique({
            where: { userId },
        })

        if (!credits) {
            credits = await prisma.user_credits.create({
                data: {
                    id: crypto.randomUUID(),
                    userId,
                    balance: 0,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
            })
        }

        return this.mapToUserCredits(credits)
    }

    async updateBalance(userId: string, newBalance: number): Promise<UserCredits> {
        const credits = await prisma.user_credits.update({
            where: { userId },
            data: {
                balance: newBalance,
                updatedAt: new Date(),
            },
        })

        return this.mapToUserCredits(credits)
    }

    async createTransaction(input: CreateTransactionInput): Promise<CreditTransaction> {
        const transaction = await prisma.credit_transaction.create({
            data: {
                id: crypto.randomUUID(),
                userId: input.userId,
                type: input.type,
                amount: input.amount,
                status: input.status ?? 'SUCCESSFUL',
                reason: input.reason || null,
                generationId: input.generationId || null,
                paymentTokenId: input.paymentTokenId || null,
                editVersionId: input.editVersionId || null,
                createdAt: new Date(),
            },
        })

        return this.mapToTransaction(transaction)
    }

    async spendCredits(input: SpendCreditsInput): Promise<UserCredits> {
        return prisma.$transaction(async (tx) => {
            const credits = await tx.user_credits.update({
                where: { userId: input.userId },
                data: { balance: { decrement: input.amount }, updatedAt: new Date() },
            })

            await tx.credit_transaction.create({
                data: {
                    id: crypto.randomUUID(),
                    userId: input.userId,
                    type: 'spend',
                    amount: -input.amount,
                    status: 'SUCCESSFUL',
                    reason: input.reason || null,
                    generationId: input.generationId || null,
                    editVersionId: input.editVersionId || null,
                    createdAt: new Date(),
                },
            })

            return this.mapToUserCredits(credits)
        })
    }

    async getTransactions(userId: string, limit?: number): Promise<CreditTransaction[]> {
        const transactions = await prisma.credit_transaction.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            ...(typeof limit === 'number' ? { take: limit } : {}),
        })

        return transactions.map(this.mapToTransaction)
    }

    async findTransactionByPaymentTokenId(
        paymentTokenId: string,
    ): Promise<CreditTransaction | null> {
        const transaction = await prisma.credit_transaction.findUnique({
            where: { paymentTokenId },
        })

        return transaction ? this.mapToTransaction(transaction) : null
    }

    async updateTransactionStatus(
        transactionId: string,
        status: CreditTransaction['status'],
    ): Promise<CreditTransaction> {
        const transaction = await prisma.credit_transaction.update({
            where: { id: transactionId },
            data: {
                status,
            },
        })

        return this.mapToTransaction(transaction)
    }

    private mapToUserCredits(data: any): UserCredits {
        return {
            id: data.id,
            userId: data.userId,
            balance: Number(data.balance),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
        }
    }

    private mapToTransaction(data: any): CreditTransaction {
        return {
            id: data.id,
            userId: data.userId,
            type: data.type,
            amount: Number(data.amount),
            status: data.status,
            reason: data.reason,
            generationId: data.generationId,
            paymentTokenId: data.paymentTokenId,
            createdAt: data.createdAt,
        }
    }
}
