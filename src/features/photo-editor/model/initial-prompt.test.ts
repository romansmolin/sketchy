import { describe, expect, it } from 'vitest'
import { MAX_INITIAL_PROMPT_LENGTH, readInitialPrompt } from './initial-prompt'

const params = (value: string | null) => ({ get: (name: string) => (name === 'prompt' ? value : null) })

describe('readInitialPrompt', () => {
    it('is null without the parameter or with only whitespace', () => {
        expect(readInitialPrompt(params(null))).toBeNull()
        expect(readInitialPrompt(params('   '))).toBeNull()
    })

    it('trims the request', () => {
        expect(readInitialPrompt(params('  make it moody  '))).toBe('make it moody')
    })

    it('caps very long requests', () => {
        expect(readInitialPrompt(params('a'.repeat(MAX_INITIAL_PROMPT_LENGTH + 50)))).toHaveLength(MAX_INITIAL_PROMPT_LENGTH)
    })
})
