export type PriceState =
    | { kind: 'free' }
    /** Balance not loaded yet: show only the cost. */
    | { kind: 'loading'; cost: number }
    | { kind: 'affordable'; cost: number; balance: number; after: number }
    | { kind: 'insufficient'; cost: number; balance: number; missing: number }

/** What an action costs against the balance. `balance` null = not loaded yet; cost 0 = free. */
export function describePrice(cost: number, balance: number | null): PriceState {
    if (cost <= 0) return { kind: 'free' }
    if (balance === null) return { kind: 'loading', cost }
    if (balance >= cost) return { kind: 'affordable', cost, balance, after: balance - cost }
    return { kind: 'insufficient', cost, balance, missing: cost - balance }
}

export { formatCredits } from '@/shared/lib/format/credits'
