'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { INITIAL_PROMPT_PARAM, readInitialPrompt } from './initial-prompt'

/** Session URL that sends `prompt` as the first request (no parameter for an empty one). */
export function initialPromptHref(projectId: string, prompt: string): string {
    const base = `/editor/${projectId}/chat`
    const value = prompt.trim()
    return value ? `${base}?${INITIAL_PROMPT_PARAM}=${encodeURIComponent(value)}` : base
}

/**
 * Sends `?prompt=` once the chat is ready, then drops it from the URL, so a reload or back
 * navigation never sends it again. Needs a Suspense boundary (useSearchParams).
 */
export function useInitialPrompt({ ready, send }: { ready: boolean; send: (prompt: string) => void }) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()
    const handledRef = useRef<string | null>(null)
    const raw = searchParams.get(INITIAL_PROMPT_PARAM)

    useEffect(() => {
        if (raw === null) return
        if (!ready || handledRef.current === raw) return
        handledRef.current = raw

        const prompt = readInitialPrompt(searchParams)
        // Clean the URL first: even if sending fails, a reload must not resend.
        const next = new URLSearchParams(searchParams.toString())
        next.delete(INITIAL_PROMPT_PARAM)
        const query = next.toString()
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
        if (prompt) send(prompt)
    }, [raw, ready, send, searchParams, router, pathname])
}
