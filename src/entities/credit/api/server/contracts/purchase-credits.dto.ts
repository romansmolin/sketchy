import { z } from 'zod'

export const purchaseCreditsSchema = z.object({
    credits: z.number().int().min(1).max(2147483647),
    currency: z.enum(['GBP', 'EUR']),
    expectedAmountCents: z.number().int().min(1).max(2147483647),
})

export type PurchaseCreditsDto = z.infer<typeof purchaseCreditsSchema>
