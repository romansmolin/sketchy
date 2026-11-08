/** A pause longer than this starts a new batch even for the same style. */
export const BATCH_GAP_MS = 30 * 60 * 1000

export type AdminGeneration = {
    id: string
    style: string
    status: string
    costCredits: number
    createdAt: Date
}

export type GenerationBatch = {
    id: string
    style: string
    count: number
    completed: number
    failed: number
    credits: number
    startedAt: Date
    endedAt: Date
}

/** Groups a user's stored generations into runs of one style close in time, newest first. */
export function groupGenerationsIntoBatches(generations: AdminGeneration[]): GenerationBatch[] {
    const chronological = [...generations].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    )
    const batches: GenerationBatch[] = []

    for (const generation of chronological) {
        let batch = batches.at(-1)
        const continuesBatch =
            batch?.style === generation.style &&
            generation.createdAt.getTime() - batch.endedAt.getTime() <= BATCH_GAP_MS

        if (!batch || !continuesBatch) {
            batch = {
                id: generation.id,
                style: generation.style,
                count: 0,
                completed: 0,
                failed: 0,
                credits: 0,
                startedAt: generation.createdAt,
                endedAt: generation.createdAt,
            }
            batches.push(batch)
        }

        batch.count += 1
        batch.credits += generation.costCredits
        batch.endedAt = generation.createdAt
        if (generation.status === 'completed') batch.completed += 1
        if (generation.status === 'failed') batch.failed += 1
    }

    return batches.reverse()
}
