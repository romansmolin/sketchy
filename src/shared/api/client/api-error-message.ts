import { AxiosError } from 'axios'

/**
 * Reads the server's error string from this repo's route shape (`{ error: string }`).
 * `normalizeError` expects the documented `{ error: { code, message } }` envelope,
 * which the API routes do not currently emit, so it cannot see these messages.
 */
export function apiErrorMessage(error: unknown): string | undefined {
    if (error instanceof AxiosError) {
        const data = error.response?.data
        if (typeof data?.error === 'string') return data.error
        if (typeof data?.error?.message === 'string') return data.error.message
    }
    return undefined
}

export function apiErrorStatus(error: unknown): number | undefined {
    return error instanceof AxiosError ? error.response?.status : undefined
}
