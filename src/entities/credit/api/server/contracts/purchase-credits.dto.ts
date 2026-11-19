import { z } from 'zod'

export const purchaseCreditsSchema = z.object({
    credits: z.number().finite().positive(),
    currency: z.enum(['GBP', 'EUR']),
    expectedAmountCents: z.number().int().positive().safe(),
})

export type PurchaseCreditsDto = z.infer<typeof purchaseCreditsSchema>
