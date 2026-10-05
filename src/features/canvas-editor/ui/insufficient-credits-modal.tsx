'use client'

import Link from 'next/link'

/** Shown when a paid canvas action is refused for lack of credits (nothing was charged). */
export function InsufficientCreditsModal({ onClose }: { onClose: () => void }) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="canvas-insufficient-title"
            data-testid="canvas-insufficient-modal"
        >
            <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-6 text-foreground shadow-lg">
                <p id="canvas-insufficient-title" className="text-base font-semibold">
                    Not enough credits
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                    You don&apos;t have enough credits for this action. You weren&apos;t charged.
                </p>
                <div className="mt-4 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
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
    )
}
