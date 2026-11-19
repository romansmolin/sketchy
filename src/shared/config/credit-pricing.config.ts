/**
 * Credit pricing constants shared by client and server.
 *
 * Pricing rule: 1 credit costs `CENTS_PER_CREDIT` cents (EUR).
 * Custom top-up amounts can include fractional credits.
 */

export const CREDIT_CURRENCY = 'EUR' as const

/** Price of a single credit, in cents. */
export const CENTS_PER_CREDIT = 2

/** Price of a single credit, in EUR. */
export const EURO_PER_CREDIT = CENTS_PER_CREDIT / 100

/** Predefined credit packs offered on the wallet page. */
export const PRESET_CREDITS = [500, 1500, 2500] as const

/** EUR value of a credit balance. */
export const creditsToEuro = (credits: number): number => credits * EURO_PER_CREDIT

/** Credits obtainable for a given EUR amount in cents. */
export const centsToCredits = (amountCents: number): number =>
    amountCents / CENTS_PER_CREDIT
