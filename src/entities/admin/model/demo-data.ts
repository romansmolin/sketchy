import { DEFAULT_STYLE_COST, GENERATION_STYLES } from '@/shared/config/generation-styles'
import {
    CANVAS_AI_REDESIGN_COST_CREDITS,
    CANVAS_HD_EXPORT_COST_CREDITS,
    CANVAS_REMOVE_BACKGROUND_COST_CREDITS,
    CANVAS_SERIES_COST_PER_FORMAT_CREDITS,
} from '@/shared/config/canvas-pricing.config'
import { COLLAGE_COST_CREDITS, EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { CENTS_PER_CREDIT, CREDIT_CURRENCY, PRESET_CREDITS } from '@/shared/config/credit-pricing.config'

/**
 * Sample data for product demos. Everything here is generated in the browser from the
 * real price lists.
 */


export type Rng = () => number

export type DemoActivityInput = { firstDate: string; lastDate: string; tokens: number; rows?: number }

export type DemoActivityRow = {
    id: string
    index: number
    date: string
    time: string
    type: string
    tokens: number
    amountCents: number
    currency: string
    status: 'Successful'
    totalSpent: number
}

export type DemoPaymentRow = {
    id: string
    /** DD.MM.YYYY, as in the payment history. */
    date: string
    tokens: number
    amountCents: number
    currency: string
    status: string
}

type GenerationKind = { label: string; cost: number }

const OTHER_KINDS: GenerationKind[] = [
    { label: 'Collage', cost: COLLAGE_COST_CREDITS },
    { label: 'Edit image (AI chat)', cost: EDIT_COST_CREDITS },
    { label: 'AI redesign (editor)', cost: CANVAS_AI_REDESIGN_COST_CREDITS },
    { label: 'Remove background (editor)', cost: CANVAS_REMOVE_BACKGROUND_COST_CREDITS },
    { label: 'HD export (editor)', cost: CANVAS_HD_EXPORT_COST_CREDITS },
    { label: 'Creative series (per format)', cost: CANVAS_SERIES_COST_PER_FORMAT_CREDITS },
]

/** Style transforms are the most common generation, so they are listed once per style. */
const KINDS: GenerationKind[] = [
    ...GENERATION_STYLES.map((style) => ({
        label: `Transform image: ${style.label}`,
        cost: style.costCredits ?? DEFAULT_STYLE_COST,
    })),
    ...OTHER_KINDS,
]

const COSTS = [...new Set(KINDS.map((kind) => kind.cost))]
const MIN_COST = Math.min(...COSTS)

/** reachable[n] is true when n can be paid out exactly with the available generation prices. */
function reachableSums(max: number): boolean[] {
    const reachable = [true]
    for (let sum = 1; sum <= max; sum++) {
        reachable[sum] = COSTS.some((cost) => cost <= sum && reachable[sum - cost])
    }
    return reachable
}

const DAY_MS = 24 * 60 * 60 * 1000
const pad = (value: number) => String(value).padStart(2, '0')
const formatDate = (date: Date) => date.toISOString().slice(0, 10)
const formatTime = (date: Date) => `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`

/** Last allowed `YYYY-MM-DD` for a report that starts on `firstDate`: six calendar months later. */
export function maxDemoLastDate(firstDate: string): string | undefined {
    const first = new Date(`${firstDate}T00:00:00Z`)
    if (Number.isNaN(first.getTime())) return undefined
    const month = first.getUTCMonth() + 6
    const lastDayOfMonth = new Date(Date.UTC(first.getUTCFullYear(), month + 1, 0)).getUTCDate()
    const max = new Date(Date.UTC(first.getUTCFullYear(), month, Math.min(first.getUTCDate(), lastDayOfMonth)))
    return formatDate(max)
}

/** Inclusive UTC day range of two `YYYY-MM-DD` strings; throws a readable error when invalid. */
function parseRange(firstDate: string, lastDate: string) {
    const start = Date.parse(`${firstDate}T00:00:00Z`)
    const end = Date.parse(`${lastDate}T00:00:00Z`) + DAY_MS - 1
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
        throw new Error('Last date must be on or after first date')
    }
    if (lastDate > maxDemoLastDate(firstDate)!) throw new Error('The period cannot be longer than 6 months')
    return { start, end }
}

/** `count` timestamps spread evenly over the range with jitter inside each slot, oldest first. */
function spreadTimestamps(count: number, start: number, end: number, rng: Rng): Date[] {
    const slot = (end - start) / count
    return Array.from({ length: count }, (_, i) => new Date(start + (i + rng()) * slot))
}

/** Throws an Error with a readable message on invalid input. */
export function generateDemoActivity(
    { firstDate, lastDate, tokens, rows }: DemoActivityInput,
    rng: Rng = Math.random,
): DemoActivityRow[] {
    const range = parseRange(firstDate, lastDate)
    if (rows !== undefined) {
        if (!Number.isSafeInteger(tokens) || tokens < 0 || !Number.isSafeInteger(rows) || rows < 0 || rows > 10000) {
            throw new Error('Enter whole numbers for tokens and generation rows (up to 10000)')
        }
        if (rows * MIN_COST > tokens) {
            throw new Error('Not enough tokens for the requested generation rows')
        }
        if (rows === 0) return []
        // Reserve the cheapest available service for each remaining row.
        let remaining = tokens
        const kinds = Array.from({ length: rows }, (_, i) => {
            const maxCost = remaining - (rows - i - 1) * MIN_COST
            const options = KINDS.filter((kind) => kind.cost <= maxCost)
            const kind = options[Math.floor(rng() * options.length)]
            remaining -= kind.cost
            return kind
        })
        let totalSpent = 0
        return spreadTimestamps(rows, range.start, range.end, rng).map((at, i) => {
            const kind = kinds[i]
            totalSpent += kind.cost
            return {
                id: crypto.randomUUID(), index: i + 1, date: formatDate(at), time: formatTime(at), type: kind.label,
                tokens: kind.cost, amountCents: kind.cost * CENTS_PER_CREDIT, currency: CREDIT_CURRENCY,
                status: 'Successful' as const, totalSpent,
            }
        }).reverse()
    }
    if (!Number.isSafeInteger(tokens) || tokens <= 0) {
        throw new Error('Tokens spend must be a positive whole number')
    }
    const reachable = reachableSums(tokens)
    if (tokens < MIN_COST || !reachable[tokens]) {
        throw new Error(`Tokens spend cannot be made up from generation prices (${COSTS.join(', ')})`)
    }

    const kinds: GenerationKind[] = []
    for (let left = tokens; left > 0; ) {
        const options = KINDS.filter((kind) => kind.cost <= left && reachable[left - kind.cost])
        const kind = options[Math.floor(rng() * options.length)]
        kinds.push(kind)
        left -= kind.cost
    }

    let totalSpent = 0
    return spreadTimestamps(kinds.length, range.start, range.end, rng).map((at, i) => {
        totalSpent += kinds[i].cost
        return {
            id: crypto.randomUUID(),
            index: i + 1,
            date: formatDate(at),
            time: formatTime(at),
            type: kinds[i].label,
            tokens: kinds[i].cost,
            amountCents: kinds[i].cost * CENTS_PER_CREDIT,
            currency: CREDIT_CURRENCY,
            status: 'Successful' as const,
            totalSpent,
        }
    }).reverse()
}

export const MAX_DEMO_PAYMENT_ROWS = 100

const ID_CHARS = '0123456789abcdefghijklmnopqrstuvwxyz'

/** Generated payment ids use a distinct prefix. */
const demoPaymentId = (rng: Rng) =>
    `gen_c${Array.from({ length: 24 }, () => ID_CHARS[Math.floor(rng() * ID_CHARS.length)]).join('')}`

export function generateDemoPayments(
    rows: number,
    firstDate: string,
    lastDate: string,
    rng: Rng = Math.random,
): DemoPaymentRow[] {
    if (!Number.isInteger(rows) || rows < 1 || rows > MAX_DEMO_PAYMENT_ROWS) {
        throw new Error(`Rows count must be between 1 and ${MAX_DEMO_PAYMENT_ROWS}`)
    }
    const range = parseRange(firstDate, lastDate)

    return spreadTimestamps(rows, range.start, range.end, rng).map((at) => {
        const tokens = PRESET_CREDITS[Math.floor(rng() * PRESET_CREDITS.length)]
        const [year, month, day] = formatDate(at).split('-')
        return {
            id: demoPaymentId(rng),
            date: `${day}.${month}.${year}`,
            tokens,
            amountCents: tokens * CENTS_PER_CREDIT,
            currency: CREDIT_CURRENCY,
            status: 'Successful' as const,
        }
    })
}
