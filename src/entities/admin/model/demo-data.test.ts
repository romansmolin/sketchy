import { describe, expect, it } from 'vitest'
import { createDemoReportSchema } from '../api/server/contracts/admin.schemas'
import { generateDemoActivity, generateDemoPayments, maxDemoLastDate } from './demo-data'

describe('generateDemoActivity', () => {
    it('spends exactly the requested tokens, inside the date range, with a running total', () => {
        const rows = generateDemoActivity({ firstDate: '2026-03-01', lastDate: '2026-03-10', tokens: 250 })

        expect(rows.reduce((sum, row) => sum + row.tokens, 0)).toBe(250)
        expect(rows[0]?.totalSpent).toBe(250)
        expect(rows.every((row) => row.amountCents === row.tokens * 2 && row.currency === 'EUR')).toBe(true)
        expect(rows.every((row) => row.status === 'Successful')).toBe(true)
        expect(rows.every((row) => row.date >= '2026-03-01' && row.date <= '2026-03-10')).toBe(true)
        const timestamps = rows.map((row) => `${row.date} ${row.time}`)
        expect(timestamps).toEqual([...timestamps].sort().reverse())
        rows.forEach((row, i) => expect(row.index).toBe(rows.length - i))
    })

    it('generates an exact total above 50,000 credits', () => {
        const rows = generateDemoActivity({ firstDate: '2026-03-01', lastDate: '2026-03-02', tokens: 50001 }, () => 0.5)
        expect(rows.reduce((sum, row) => sum + row.tokens, 0)).toBe(50001)
        expect(rows[0]?.totalSpent).toBe(50001)
        expect(createDemoReportSchema.safeParse({ email: 'test@example.com', period: 'March 2026', activity: rows, payments: null }).success).toBe(true)
        expect(createDemoReportSchema.safeParse({ email: 'test@example.com', period: 'March 2026', activity: Array(50001).fill(rows[0]), payments: null }).success).toBe(true)
    })

    it('orders generations from the same day by time, newest first', () => {
        const rows = generateDemoActivity({ firstDate: '2026-03-01', lastDate: '2026-03-01', tokens: 250 }, () => 0.5)

        expect(rows.length).toBeGreaterThan(1)
        expect(rows.map((row) => row.time)).toEqual(rows.map((row) => row.time).sort().reverse())
        expect(rows[0].totalSpent).toBe(250)
        expect(rows.at(-1)?.totalSpent).toBe(rows.at(-1)?.tokens)
    })

    it('rejects an inverted range and token totals no price combination can reach', () => {
        expect(() =>
            generateDemoActivity({ firstDate: '2026-03-10', lastDate: '2026-03-01', tokens: 50 }),
        ).toThrow('Last date')
        expect(() =>
            generateDemoActivity({ firstDate: '2026-03-01', lastDate: '2026-03-02', tokens: 1 }),
        ).toThrow('Tokens spend')
    })
})

describe('generateDemoPayments', () => {
    it('prices every row at the site rate and gives each a unique generated id', () => {
        const rows = generateDemoPayments(5, '2026-03-01', '2026-03-31')

        expect(rows).toHaveLength(5)
        expect(rows.every((row) => row.amountCents === row.tokens * 2)).toBe(true)
        expect(new Set(rows.map((row) => row.id)).size).toBe(5)
        expect(rows.every((row) => row.id.startsWith('gen_') && row.status === 'Successful')).toBe(true)
    })

    it('rejects an out-of-range row count', () => {
        expect(() => generateDemoPayments(0, '2026-03-01', '2026-03-31')).toThrow('Rows count')
    })
})

describe('six-month limit', () => {
    it('allows exactly six calendar months and rejects anything longer', () => {
        expect(maxDemoLastDate('2026-03-15')).toBe('2026-09-15')
        expect(maxDemoLastDate('2026-08-31')).toBe('2027-02-28')

        expect(generateDemoActivity({ firstDate: '2026-03-15', lastDate: '2026-09-15', tokens: 100 })).not.toHaveLength(0)
        expect(() =>
            generateDemoActivity({ firstDate: '2026-03-15', lastDate: '2026-09-16', tokens: 100 }),
        ).toThrow('6 months')
        expect(() => generateDemoPayments(3, '2026-03-15', '2027-03-15')).toThrow('6 months')
    })
})
