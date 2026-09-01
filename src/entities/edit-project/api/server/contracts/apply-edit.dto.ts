import { z } from 'zod'

export const applyEditSchema = z.object({
    prompt: z
        .string()
        .trim()
        .min(1, 'Describe what you want to change')
        .max(1000, 'Prompt must be at most 1000 characters'),
    baseVersionId: z.string().optional(),
})

export type ApplyEditDto = z.infer<typeof applyEditSchema>
