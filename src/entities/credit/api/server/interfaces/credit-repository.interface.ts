import type {
    UserCredits,
    CreditTransaction,
    CreateTransactionInput,
    SpendCreditsInput,
} from '../../../model/types'

export interface ICreditRepository {
    getOrCreateBalance(userId: string): Promise<UserCredits>
    updateBalance(userId: string, newBalance: number): Promise<UserCredits>
    createTransaction(input: CreateTransactionInput): Promise<CreditTransaction>
    /**
     * Atomically decrements the balance (relative) and writes the spend
     * transaction in one DB transaction — no read-modify-write race, and a
     * concurrent purchase landing mid-edit is not clobbered.
     */
    spendCredits(input: SpendCreditsInput): Promise<UserCredits>
    getTransactions(userId: string, limit?: number): Promise<CreditTransaction[]>
    findTransactionByPaymentTokenId(paymentTokenId: string): Promise<CreditTransaction | null>
    updateTransactionStatus(
        transactionId: string,
        status: CreditTransaction['status'],
    ): Promise<CreditTransaction>
}
