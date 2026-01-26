import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import { ICreditRepository } from '../interfaces/credit-repository.interface'
import type { UserCredits, CreditTransaction, CreateTransactionInput } from '../../../model/types'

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
                reason: input.reason || null,
                generationId: input.generationId || null,
                createdAt: new Date(),
            },
        })

        return this.mapToTransaction(transaction)
    }

    async getTransactions(userId: string, limit = 50): Promise<CreditTransaction[]> {
        const transactions = await prisma.credit_transaction.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: limit,
        })

        return transactions.map(this.mapToTransaction)
    }

    private mapToUserCredits(data: any): UserCredits {
        return {
            id: data.id,
            userId: data.userId,
            balance: data.balance,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
        }
    }

    private mapToTransaction(data: any): CreditTransaction {
        return {
            id: data.id,
            userId: data.userId,
            type: data.type,
            amount: data.amount,
            reason: data.reason,
            generationId: data.generationId,
            createdAt: data.createdAt,
        }
    }
}
