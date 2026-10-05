'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Loader2, Send, Sparkles, Zap } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { PriceTag } from '@/shared/ui/price-tag'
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
    balance: number
    canAfford: boolean
    insufficientOpen: boolean
    onCloseInsufficient: () => void
    onSend: (prompt: string) => void
}

export function EditorChat({
    versions,
    pendingPrompt,
    isEditing,
    balance,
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
        <section
            className="flex h-[52%] min-h-0 w-full shrink-0 flex-col border-t border-border md:h-auto md:w-96 md:border-t-0 md:border-l"
            data-testid="editor-chat"
        >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
                <h2 className="text-sm font-semibold">Conversation</h2>
                <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1 text-sm font-semibold" data-testid="editor-credits">
                        <Zap className="size-4 text-amber-500" /> {balance}
                    </span>
                    <Button asChild size="xs" variant="outline">
                        <Link href="/wallet">Buy credits</Link>
                    </Button>
                </div>
            </div>

            <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {edits.length === 0 && !pendingPrompt && (
                    <div className="flex h-full flex-col items-center justify-center gap-2 px-2 text-center" data-testid="chat-empty">
                        <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <Sparkles className="size-5" aria-hidden />
                        </span>
                        <p className="text-sm font-semibold">What should we change?</p>
                        <p className="max-w-64 text-xs text-muted-foreground">
                            Tell AI what you want to change on this photo, or pick a suggestion below. Each edit costs{' '}
                            {EDIT_COST_CREDITS} credits; failed edits are free.
                        </p>
                    </div>
                )}

                {edits.map((version) => (
                    <div key={version.id} className="space-y-2" data-testid="chat-turn">
                        <div className="ml-8 rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                            {version.prompt}
                        </div>
                        {version.status === 'processing' && (
                            <div className="mr-8 flex items-center gap-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" /> Editing your image...
                            </div>
                        )}
                        {version.status === 'completed' && (
                            <div className="mr-8 space-y-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-foreground">
                                <p>Done. Applied: {version.prompt}.</p>
                                {version.imageUrl && (
                                    <img src={version.imageUrl} alt="" className="max-h-40 rounded-lg" />
                                )}
                            </div>
                        )}
                        {version.status === 'failed' && version.assistantNote && (
                            <div
                                className="mr-8 space-y-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-foreground"
                                data-testid="chat-assistant-note"
                            >
                                <p>{version.assistantNote}</p>
                                <p className="text-xs text-muted-foreground">
                                    No edit was applied and no credits were charged.
                                </p>
                            </div>
                        )}
                        {version.status === 'failed' && !version.assistantNote && (
                            <div
                                className="mr-8 rounded-2xl rounded-bl-sm bg-destructive/10 px-3 py-2 text-sm text-destructive"
                                data-testid="chat-error"
                            >
                                <p>Edit failed: {version.errorMessage ?? 'unknown error'}</p>
                                <p className="mt-1 text-xs text-destructive/80">
                                    Your credits were not charged.
                                </p>
                                <button
                                    type="button"
                                    disabled={isEditing || !version.prompt}
                                    onClick={() => version.prompt && onSend(version.prompt)}
                                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-destructive/40 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-40"
                                    data-testid="chat-retry"
                                >
                                    Retry
                                    <PriceTag cost={EDIT_COST_CREDITS} />
                                </button>
                            </div>
                        )}
                    </div>
                ))}

                {pendingPrompt && (
                    <div className="space-y-2">
                        <div className="ml-8 rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                            {pendingPrompt}
                        </div>
                        <div className="mr-8 flex items-center gap-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" /> Editing your image...
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-3 border-t border-border p-3 md:p-4">
                {/* One swipeable row on phones, wrapped on desktop. */}
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 md:mx-0 md:flex-wrap md:px-0">
                    {QUICK_CHIPS.map((chip) => (
                        <button
                            key={chip.label}
                            type="button"
                            disabled={isEditing || !canAfford}
                            onClick={() => onSend(chip.prompt)}
                            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-40"
                            data-testid="chat-chip"
                        >
                            {chip.label}
                            {/* A chip sends a paid edit straight away: say so on the chip. */}
                            <PriceTag cost={EDIT_COST_CREDITS} className="text-muted-foreground" />
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setStylesOpen((v) => !v)}
                        aria-expanded={stylesOpen}
                        className="flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs whitespace-nowrap text-foreground hover:bg-accent"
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
                                className="flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
                            >
                                {style.label}
                                <PriceTag cost={EDIT_COST_CREDITS} />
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
                        aria-label="Describe your edit"
                        placeholder="Describe what you want to change..."
                        className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        data-testid="chat-input"
                    />
                    <button
                        type="button"
                        onClick={submit}
                        disabled={isEditing || !input.trim() || !canAfford}
                        className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold whitespace-nowrap text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
                        data-testid="chat-send"
                    >
                        {isEditing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span>
                            Edit<span className="hidden sm:inline"> image</span>
                        </span>
                        <PriceTag cost={EDIT_COST_CREDITS} />
                    </button>
                </div>
                {!canAfford && (
                    <p className="text-xs text-amber-600">
                        Not enough credits. <Link href="/wallet" className="underline">Buy credits</Link>
                    </p>
                )}
            </div>

            {insufficientOpen && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" data-testid="insufficient-modal">
                    <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-6 text-foreground shadow-lg">
                        <p className="text-base font-semibold">Not enough credits</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            You don&apos;t have enough credits to create this edit.
                        </p>
                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={onCloseInsufficient}
                                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent"
                            >
                                Close
                            </button>
                            <Link
                                href="/wallet"
                                className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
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
