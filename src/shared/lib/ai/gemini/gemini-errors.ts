import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'

/** Every AI flow charges only after success, so a failure never costs credits. */
export const AI_UNAVAILABLE_MESSAGE = "The AI is overloaded right now. Try again in a minute — you weren't charged."
export const AI_FAILED_MESSAGE = "The AI couldn't process this request. Try again — you weren't charged."

/** HTTP statuses Gemini returns for overload, rate limits and timeouts: worth retrying. */
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504])
/** gRPC-style statuses carried in the JSON error body. */
const TRANSIENT_CODES = ['UNAVAILABLE', 'RESOURCE_EXHAUSTED', 'DEADLINE_EXCEEDED']

/** Delays before each retry of a thrown transient error, ms. */
const TRANSIENT_RETRY_DELAYS_MS = [1000, 3000]

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Overload, rate limit, timeout or a dropped connection: the same request may succeed later. */
export function isTransientAiError(error: unknown): boolean {
    if (!(error instanceof Error)) return false
    const status = (error as { status?: unknown }).status
    if (typeof status === 'number' && TRANSIENT_STATUSES.has(status)) return true
    if (error.message === 'fetch failed') return true
    return TRANSIENT_CODES.some((code) => error.message.includes(`"${code}"`))
}

/**
 * The error a user may see. Our own AppErrors pass through; anything else from the
 * provider (raw JSON bodies, SDK errors) becomes a plain message — details stay in the logs.
 */
export function toAiError(error: unknown): AppError {
    if (error instanceof AppError) return error
    if (isTransientAiError(error)) return new AppError(AI_UNAVAILABLE_MESSAGE, ErrorCode.AI_UNAVAILABLE, 503)
    return new AppError(AI_FAILED_MESSAGE, ErrorCode.AI_FAILED, 502)
}

/** Runs one provider request, retrying transient failures; throws a user-facing AppError. */
export async function callAiWithRetry<T>(request: () => Promise<T>, logPrefix: string): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await request()
        } catch (error) {
            const delay = TRANSIENT_RETRY_DELAYS_MS[attempt - 1]
            const retry = isTransientAiError(error) && delay !== undefined
            console.error(`${logPrefix} request threw`, {
                attempt,
                retryInMs: retry ? delay : null,
                error: error instanceof Error ? error.message : error,
            })
            if (!retry) throw toAiError(error)
            await sleep(delay)
        }
    }
}
