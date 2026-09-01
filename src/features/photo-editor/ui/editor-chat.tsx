'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Loader2, Send } from 'lucide-react'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { GENERATION_STYLES } from '@/shared/config/generation-styles'
import type { VersionDto } from '../api/client/services/project.service'

const QUICK_CHIPS: Array<{ label: string; prompt: string }> = [
    { label: 'Remove background', prompt: 'Remove the background and replace it with a clean white background' },
    { label: 'Improve lighting', prompt: 'Improve the lighting: balanced exposure, natural tones' },
    { label: 'Make cinematic', prompt: 'Make the photo look cinematic with a filmic color grade' },
    { label: 'Remove object', prompt: 'Remove the most distracting object in the background' },
    { label: 'Change background', prompt: 'Replace the background with a sunny beach' },
    { label: 'Enhance quality', prompt: 'Enhance overall quality, sharpness and detail' },
]

type EditorChatProps = {
    versions: VersionDto[]
    pendingPrompt: string | null
    isEditing: boolean
    canAfford: boolean
    insufficientOpen: boolean
    onCloseInsufficient: () => void
    onSend: (prompt: string) => void
}

export function EditorChat({
    versions,
    pendingPrompt,
    isEditing,
    canAfford,
    insufficientOpen,
    onCloseInsufficient,
    onSend,
}: EditorChatProps) {
    const [input, setInput] = useState('')
    const [stylesOpen, setStylesOpen] = useState(false)
    const scrollRef = useRef<HTMLDivElement>(null)

    const edits = versions.filter((v) => v.parentVersionId !== null)

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
    }, [edits.length, pendingPrompt])

    const submit = () => {
        const prompt = input.trim()
        if (!prompt || isEditing) return
        setInput('')
        onSend(prompt)
    }

    return (
        <section className="flex h-screen w-96 shrink-0 flex-col border-l border-neutral-800" data-testid="editor-chat">
            <div className="border-b border-neutral-800 px-4 py-3">
                <h2 className="text-sm font-semibold">AI editing</h2>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {edits.length === 0 && !pendingPrompt && (
                    <p className="text-sm text-neutral-500">
                        Tell AI what you want to change on this photo.
                    </p>
                )}

                {edits.map((version) => (
                    <div key={version.id} className="space-y-2" data-testid="chat-turn">
                        <div className="ml-8 rounded-2xl rounded-br-sm bg-neutral-800 px-3 py-2 text-sm">
                            {version.prompt}
                        </div>
                        {version.status === 'processing' && (
                            <div className="mr-8 flex items-center gap-2 rounded-2xl rounded-bl-sm bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
                                <Loader2 className="h-4 w-4 animate-spin" /> Editing your image...
                            </div>
                        )}
                        {version.status === 'completed' && (
                            <div className="mr-8 space-y-2 rounded-2xl rounded-bl-sm bg-neutral-900 px-3 py-2 text-sm text-neutral-300">
                                <p>Done. Applied: {version.prompt}.</p>
                                {version.imageUrl && (
                                    <img src={version.imageUrl} alt="" className="max-h-40 rounded-lg" />
                                )}
                            </div>
                        )}
                        {version.status === 'failed' && version.assistantNote && (
                            <div
                                className="mr-8 space-y-1 rounded-2xl rounded-bl-sm bg-neutral-900 px-3 py-2 text-sm text-neutral-300"
                                data-testid="chat-assistant-note"
                            >
                                <p>{version.assistantNote}</p>
                                <p className="text-xs text-neutral-500">
                                    No edit was applied and no credits were charged.
                                </p>
                            </div>
                        )}
                        {version.status === 'failed' && !version.assistantNote && (
                            <div className="mr-8 rounded-2xl rounded-bl-sm bg-rose-950/60 px-3 py-2 text-sm text-rose-300">
                                <p>Edit failed: {version.errorMessage ?? 'unknown error'}</p>
                                <p className="mt-1 text-xs text-rose-400/80">
                                    Your credits were not charged.
                                </p>
                                <button
                                    type="button"
                                    disabled={isEditing || !version.prompt}
                                    onClick={() => version.prompt && onSend(version.prompt)}
                                    className="mt-2 rounded-full border border-rose-800 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-900/40 disabled:opacity-40"
                                    data-testid="chat-retry"
                                >
                                    Retry
                                </button>
                            </div>
                        )}
                    </div>
                ))}

                {pendingPrompt && (
                    <div className="space-y-2">
                        <div className="ml-8 rounded-2xl rounded-br-sm bg-neutral-800 px-3 py-2 text-sm">
                            {pendingPrompt}
                        </div>
                        <div className="mr-8 flex items-center gap-2 rounded-2xl rounded-bl-sm bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
                            <Loader2 className="h-4 w-4 animate-spin" /> Editing your image...
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-3 border-t border-neutral-800 p-4">
                <div className="flex flex-wrap gap-1.5">
                    {QUICK_CHIPS.map((chip) => (
                        <button
                            key={chip.label}
                            type="button"
                            disabled={isEditing || !canAfford}
                            onClick={() => onSend(chip.prompt)}
                            className="rounded-full border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-900 disabled:opacity-40"
                            data-testid="chat-chip"
                        >
                            {chip.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setStylesOpen((v) => !v)}
                        className="flex items-center gap-1 rounded-full border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-900"
                        data-testid="chat-styles-toggle"
                    >
                        Styles <ChevronDown className={`h-3 w-3 transition ${stylesOpen ? 'rotate-180' : ''}`} />
                    </button>
                </div>

                {stylesOpen && (
                    <div className="flex flex-wrap gap-1.5" data-testid="chat-style-chips">
                        {GENERATION_STYLES.map((style) => (
                            <button
                                key={style.id}
                                type="button"
                                disabled={isEditing || !canAfford}
                                onClick={() => onSend(style.prompt)}
                                className="rounded-full border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-400 hover:text-neutral-100 disabled:opacity-40"
                            >
                                {style.label}
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex items-end gap-2">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                submit()
                            }
                        }}
                        rows={2}
                        maxLength={1000}
                        placeholder="Describe what you want to change..."
                        className="flex-1 resize-none rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none placeholder:text-neutral-500 focus:border-neutral-500"
                        data-testid="chat-input"
                    />
                    <button
                        type="button"
                        onClick={submit}
                        disabled={isEditing || !input.trim() || !canAfford}
                        className="flex items-center gap-1.5 rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold text-neutral-900 hover:bg-white disabled:opacity-40"
                        data-testid="chat-send"
                    >
                        {isEditing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        Edit image · {EDIT_COST_CREDITS} credits
                    </button>
                </div>
                {!canAfford && (
                    <p className="text-xs text-amber-400">
                        Not enough credits. <Link href="/wallet" className="underline">Buy credits</Link>
                    </p>
                )}
            </div>

            {insufficientOpen && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" data-testid="insufficient-modal">
                    <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
                        <p className="text-base font-semibold">Not enough credits</p>
                        <p className="mt-1 text-sm text-neutral-400">
                            You don&apos;t have enough credits to create this edit.
                        </p>
                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={onCloseInsufficient}
                                className="rounded-lg border border-neutral-700 px-3 py-1.5 text-sm"
                            >
                                Close
                            </button>
                            <Link
                                href="/wallet"
                                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold text-neutral-900"
                            >
                                Buy credits
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </section>
    )
}
