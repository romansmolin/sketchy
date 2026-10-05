import { z } from 'zod'

export const removeBackgroundSchema = z.object({
    versionId: z.string().min(1).max(100),
})

export type RemoveBackgroundDto = z.infer<typeof removeBackgroundSchema>
