export type PurchaseCurrency = 'GBP' | 'EUR'

/** Suggested credit amounts shown at checkout. */
export const PURCHASE_PACK_CREDITS = [1000, 2000, 3000, 4000, 180000, 200000] as const

/** Fixed prices for legacy EUR amounts, in cents. */
export const FIXED_PACK_PRICES_EUR: Readonly<Record<number, number>> = {
    201000: 240757,
    178600: 213869,
    4170: 5000,
    3500: 4202,
    2300: 2806,
    1100: 1353,
}

export function purchasePriceCents(credits: number, currency: PurchaseCurrency, gbpToEur: number | null): number | null {
    if (!Number.isFinite(credits) || credits <= 0) return null
    if (currency === 'GBP') {
        const cents = Math.round(credits)
        return Number.isSafeInteger(cents) && cents > 0 ? cents : null
    }
    const fixedPrice = FIXED_PACK_PRICES_EUR[credits]
    if (fixedPrice !== undefined) return fixedPrice
    if (gbpToEur === null || !Number.isFinite(gbpToEur) || gbpToEur <= 0) return null
    const cents = Math.round(credits * gbpToEur)
    return Number.isSafeInteger(cents) && cents > 0 ? cents : null
}
