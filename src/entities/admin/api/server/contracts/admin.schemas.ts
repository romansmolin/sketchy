import { z } from 'zod'
import { MAX_DEMO_PAYMENT_ROWS, MAX_DEMO_TOKENS } from '../../../model/demo-data'

export const getUserActivitySchema = z.object({
    email: z.string().trim().toLowerCase().email(),
})

export const generateReceiptSchema = z.object({
    paymentTokenId: z.string().min(1),
    format: z.enum(['api', 'pdf']).default('api'),
})

const short = z.string().max(80)

const demoActivityRowSchema = z.object({
    index: z.number().int().positive(),
    date: short,
    time: short,
    type: short,
    tokens: z.number().int().positive(),
    amountCents: z.number().int().positive(),
    currency: z.string().length(3),
    status: z.literal('Successful'),
    totalSpent: z.number().int().positive(),
})

const demoPaymentRowSchema = z.object({
    id: short,
    date: short,
    tokens: z.number().int().positive(),
    amountCents: z.number().int().positive(),
    currency: z.string().length(3),
    status: z.literal('Successful'),
})

/** Rows are produced by the demo generators; the server only renders them. */
export const createDemoReportSchema = z
    .object({
        email: z.string().trim().email().max(254),
        period: short,
        activity: z.array(demoActivityRowSchema).max(MAX_DEMO_TOKENS).nullable(),
        payments: z.array(demoPaymentRowSchema).max(MAX_DEMO_PAYMENT_ROWS).nullable(),
    })
    .refine((report) => report.activity?.length || report.payments?.length, {
        message: 'Generate activity or payments first',
    })
