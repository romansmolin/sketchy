import { z } from 'zod'
import { MAX_CREDITS, MIN_CREDITS } from '@/shared/config/credit-pricing.config'

export const purchaseCreditsSchema = z.object({
    credits: z.number().int().min(MIN_CREDITS).max(MAX_CREDITS),
})

export type PurchaseCreditsDto = z.infer<typeof purchaseCreditsSchema>
