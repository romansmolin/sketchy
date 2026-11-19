import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import type {
    AdminUserActivity,
    IAdminRepository,
    ReceiptPurchase,
} from '../interfaces/admin-repository.interface'

// shortcut: only the newest generations are grouped, paginate if one user ever exceeds this.
const MAX_GENERATIONS = 5000

@injectable()
export class PrismaAdminRepository implements IAdminRepository {
    async findUserActivity(email: string): Promise<AdminUserActivity | null> {
        const user = await prisma.user.findUnique({
            where: { email },
            select: {
                id: true,
                email: true,
                name: true,
                createdAt: true,
                credits: { select: { balance: true } },
                generations: {
                    select: { id: true, style: true, status: true, costCredits: true, createdAt: true },
                    orderBy: { createdAt: 'desc' },
                    take: MAX_GENERATIONS,
                },
                paymentTokens: {
                    select: {
                        id: true,
                        status: true,
                        amountCents: true,
                        currency: true,
                        createdAt: true,
                        creditTransaction: { select: { amount: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                },
            },
        })

        if (!user) return null

        return {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                createdAt: user.createdAt,
                balance: Number(user.credits?.balance ?? 0),
            },
            generations: user.generations,
            purchases: user.paymentTokens.map(({ creditTransaction, ...payment }) => ({
                ...payment,
                credits: creditTransaction ? Number(creditTransaction.amount) : null,
            })),
        }
    }

    async findPurchaseForReceipt(paymentTokenId: string): Promise<ReceiptPurchase | null> {
        const payment = await prisma.payment_token.findUnique({
            where: { id: paymentTokenId },
            select: {
                id: true,
                status: true,
                amountCents: true,
                currency: true,
                createdAt: true,
                user: { select: { email: true } },
                creditTransaction: { select: { amount: true, status: true } },
            },
        })

        if (!payment) return null

        return {
            id: payment.id,
            email: payment.user.email,
            paymentStatus: payment.status,
            transactionStatus: payment.creditTransaction?.status ?? null,
            amountCents: payment.amountCents,
            currency: payment.currency,
            credits: payment.creditTransaction ? Number(payment.creditTransaction.amount) : null,
            createdAt: payment.createdAt,
        }
    }
}
