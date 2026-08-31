/**
 * Credit pricing constants shared by client and server.
 *
 * Pricing rule: 1 credit costs `CENTS_PER_CREDIT` cents (EUR).
 * Custom top-up amounts are bounded by MIN/MAX and floored to whole credits.
 */

export const CREDIT_CURRENCY = 'EUR' as const

/** Price of a single credit, in cents. */
export const CENTS_PER_CREDIT = 2

/** Price of a single credit, in EUR. */
export const EURO_PER_CREDIT = CENTS_PER_CREDIT / 100

/** Predefined credit packs offered on the wallet page. */
export const PRESET_CREDITS = [500, 1500, 2500] as const

/** Minimum purchase: €10.00. */
export const MIN_PURCHASE_CENTS = 1000
export const MIN_CREDITS = MIN_PURCHASE_CENTS / CENTS_PER_CREDIT

/** Maximum purchase: €500.00. */
export const MAX_PURCHASE_CENTS = 50000
export const MAX_CREDITS = MAX_PURCHASE_CENTS / CENTS_PER_CREDIT

/** EUR value of a credit balance. */
export const creditsToEuro = (credits: number): number => credits * EURO_PER_CREDIT

/** Whole credits obtainable for a given EUR amount (in cents), floored. */
export const centsToCredits = (amountCents: number): number =>
    Math.floor(amountCents / CENTS_PER_CREDIT)
