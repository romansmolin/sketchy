/**
 * Credit domain types
 */

export type TransactionType = 'grant' | 'spend' | 'refund' | 'adjustment'
export type CreditTransactionStatus = 'PENDING' | 'SUCCESSFUL' | 'FAILED'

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
    status: CreditTransactionStatus
    reason: string | null
    generationId: string | null
    paymentTokenId: string | null
    createdAt: Date
}

export interface SpendCreditsInput {
    userId: string
    amount: number
    reason?: string
    editVersionId?: string
    generationId?: string
}

export interface CreateTransactionInput {
    userId: string
    type: TransactionType
    amount: number
    status?: CreditTransactionStatus
    reason?: string
    generationId?: string
    paymentTokenId?: string
    editVersionId?: string
}
