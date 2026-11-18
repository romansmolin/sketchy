export type PurchaseCurrency = 'GBP' | 'EUR'

/** Fixed prices for these EUR packages, in cents. */
export const FIXED_PACK_PRICES_EUR: Readonly<Record<number, number>> = {
    201000: 240757,
    178600: 213869,
    4170: 5000,
    3500: 4202,
    2300: 2806,
    1100: 1353,
}

export function purchasePriceCents(credits: number, currency: PurchaseCurrency, gbpToEur: number | null): number | null {
    if (!Number.isSafeInteger(credits) || credits <= 0 || credits > 2147483647) return null
    if (currency === 'GBP') return credits
    const fixedPrice = FIXED_PACK_PRICES_EUR[credits]
    if (fixedPrice !== undefined) return fixedPrice
    if (gbpToEur === null || !Number.isFinite(gbpToEur) || gbpToEur <= 0) return null
    const cents = Math.round(credits * gbpToEur)
    return Number.isSafeInteger(cents) && cents > 0 && cents <= 2147483647 ? cents : null
}
