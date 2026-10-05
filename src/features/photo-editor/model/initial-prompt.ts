/** Search param that carries the first request from a new chat to the session page. */
export const INITIAL_PROMPT_PARAM = 'prompt'
export const MAX_INITIAL_PROMPT_LENGTH = 2000

/** The first request to send, or null when there is none worth sending. */
export function readInitialPrompt(params: { get(name: string): string | null }): string | null {
    const value = params.get(INITIAL_PROMPT_PARAM)?.trim()
    return value ? value.slice(0, MAX_INITIAL_PROMPT_LENGTH) : null
}
