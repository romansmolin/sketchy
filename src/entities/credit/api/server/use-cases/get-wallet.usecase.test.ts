import { describe, expect, it, vi } from 'vitest'
import type { ICreditRepository } from '../interfaces/credit-repository.interface'
import { GetWalletUseCase } from './get-wallet.usecase'
import { purchaseCreditsSchema } from '../contracts/purchase-credits.dto'

describe('fractional credit amounts', () => {
    it('accepts fractional purchases above 50,000 credits', () => {
        expect(purchaseCreditsSchema.safeParse({ credits: 50000.1, currency: 'GBP', expectedAmountCents: 50000 }).success).toBe(true)
        expect(purchaseCreditsSchema.safeParse({ credits: 0, currency: 'GBP', expectedAmountCents: 0 }).success).toBe(false)
    })

    it('adds fractional wallet transactions without floating point rounding artifacts', async () => {
        const repo = {
            getOrCreateBalance: vi.fn().mockResolvedValue({ balance: 50000.3 }),
            getTransactions: vi.fn().mockResolvedValue([
                { type: 'grant', status: 'SUCCESSFUL', amount: 50000.1 },
                { type: 'grant', status: 'SUCCESSFUL', amount: 0.2 },
                { type: 'grant', status: 'PENDING', amount: 0.1 },
                { type: 'grant', status: 'PENDING', amount: 0.2 },
            ]),
        }
        const result = await new GetWalletUseCase(repo as unknown as ICreditRepository).execute('user')
        expect(result.wallet).toMatchObject({ balance: 50000.3, totalPurchased: 50000.3, pendingCredits: 0.3 })
    })
})
