import type { AdminGeneration } from '../../../model/group-generations'

export type AdminPurchase = {
    id: string
    status: string
    amountCents: number
    currency: string
    credits: number | null
    createdAt: Date
}

export type AdminUserActivity = {
    user: { id: string; email: string; name: string; createdAt: Date; balance: number }
    generations: AdminGeneration[]
    purchases: AdminPurchase[]
}

export type ReceiptPurchase = {
    id: string
    email: string
    paymentStatus: string
    transactionStatus: string | null
    amountCents: number
    currency: string
    credits: number | null
    createdAt: Date
}

export interface IAdminRepository {
    findUserActivity(email: string): Promise<AdminUserActivity | null>
    findPurchaseForReceipt(paymentTokenId: string): Promise<ReceiptPurchase | null>
}
