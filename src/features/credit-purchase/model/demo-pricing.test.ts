import { describe, expect, it } from 'vitest'
import { demoPriceCents } from './demo-pricing'

describe('demoPriceCents', () => {
    it('prices GBP, converts EUR, and applies fixed EUR package prices', () => {
        expect(demoPriceCents(1400, 'GBP', null)).toBe(1400)
        expect(demoPriceCents(1400, 'EUR', 1.2345)).toBe(1728)
        expect(demoPriceCents(1100, 'EUR', 1.1)).toBe(1353)
        expect(demoPriceCents(2300, 'EUR', 1.1)).toBe(2806)
        expect(demoPriceCents(3500, 'EUR', 1.1)).toBe(4202)
        expect(demoPriceCents(4170, 'EUR', 1.1)).toBe(5000)
        expect(demoPriceCents(178600, 'EUR', 1.1)).toBe(213869)
        expect(demoPriceCents(201000, 'EUR', null)).toBe(240757)
    })

    it('rejects invalid amounts and missing or invalid rates', () => {
        expect(demoPriceCents(1.5, 'GBP', null)).toBe(2)
        expect(demoPriceCents(50000.5, 'GBP', null)).toBe(50001)
        expect(demoPriceCents(5000.5, 'EUR', 1.2)).toBe(6001)
        expect(demoPriceCents(0, 'GBP', null)).toBeNull()
        expect(demoPriceCents(1400, 'EUR', null)).toBeNull()
        expect(demoPriceCents(1400, 'EUR', -1)).toBeNull()
        expect(demoPriceCents(Number.MAX_SAFE_INTEGER, 'EUR', 2)).toBeNull()
    })
})
