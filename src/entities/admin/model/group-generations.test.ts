import { describe, expect, it } from 'vitest'
import { BATCH_GAP_MS, groupGenerationsIntoBatches, type AdminGeneration } from './group-generations'

const START = new Date('2026-03-04T10:00:00Z').getTime()

const generation = (id: string, style: string, offsetMs: number, status = 'completed'): AdminGeneration => ({
    id,
    style,
    status,
    costCredits: 5,
    createdAt: new Date(START + offsetMs),
})

describe('groupGenerationsIntoBatches', () => {
    it('groups consecutive same-style runs regardless of input order, newest first', () => {
        const batches = groupGenerationsIntoBatches([
            generation('c', 'noir', 120_000),
            generation('a', 'anime', 0),
            generation('b', 'anime', 60_000, 'failed'),
        ])

        expect(batches).toMatchObject([
            { id: 'c', style: 'noir', count: 1, completed: 1, failed: 0, credits: 5 },
            { id: 'a', style: 'anime', count: 2, completed: 1, failed: 1, credits: 10 },
        ])
    })

    it('splits the same style on a pause longer than the gap, but not at exactly the gap', () => {
        const batches = groupGenerationsIntoBatches([
            generation('a', 'anime', 0),
            generation('b', 'anime', BATCH_GAP_MS),
            generation('c', 'anime', BATCH_GAP_MS * 2 + 1),
        ])

        expect(batches.map((batch) => batch.count)).toEqual([1, 2])
    })

    it('returns no batches for no generations', () => {
        expect(groupGenerationsIntoBatches([])).toEqual([])
    })
})
