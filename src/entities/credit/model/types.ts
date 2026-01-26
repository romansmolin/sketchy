/**
 * Credit domain types
 */

export type TransactionType = 'grant' | 'spend' | 'refund' | 'adjustment'

export interface UserCredits {
    id: string
    userId: string
    balance: number
    createdAt: Date
    updatedAt: Date
}

export interface CreditTransaction {
    id: string
    userId: string
    type: TransactionType
    amount: number
    reason: string | null
    generationId: string | null
    createdAt: Date
}

export interface CreateTransactionInput {
    userId: string
    type: TransactionType
    amount: number
    reason?: string
    generationId?: string
}
