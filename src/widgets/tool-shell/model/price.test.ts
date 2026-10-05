import { describe, expect, it } from 'vitest'
import { describePrice, formatCredits } from './price'

describe('describePrice', () => {
    it('zero cost is free, whatever the balance', () => {
        expect(describePrice(0, null)).toEqual({ kind: 'free' })
        expect(describePrice(0, 0)).toEqual({ kind: 'free' })
    })

    it('an unknown balance only shows the cost', () => {
        expect(describePrice(5, null)).toEqual({ kind: 'loading', cost: 5 })
    })

    it('enough credits shows the balance after', () => {
        expect(describePrice(12, 100)).toEqual({ kind: 'affordable', cost: 12, balance: 100, after: 88 })
    })

    it('a balance equal to the cost is affordable', () => {
        expect(describePrice(15, 15)).toEqual({ kind: 'affordable', cost: 15, balance: 15, after: 0 })
    })

    it('too few credits says how many are missing', () => {
        expect(describePrice(12, 4)).toEqual({ kind: 'insufficient', cost: 12, balance: 4, missing: 8 })
    })
})

describe('formatCredits', () => {
    it('groups thousands', () => {
        expect(formatCredits(49785)).toBe('49,785')
    })
})
