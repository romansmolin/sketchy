import { z } from 'zod'

export const getUserActivitySchema = z.object({
    email: z.string().trim().toLowerCase().email(),
})

export const generateReceiptSchema = z.object({
    paymentTokenId: z.string().min(1),
    format: z.enum(['api', 'pdf']).default('api'),
})
