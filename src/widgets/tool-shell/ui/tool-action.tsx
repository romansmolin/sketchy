import type { ReactNode } from 'react'
import { PriceSummary } from './price-summary'

interface ToolActionProps {
    label: string
    cost: number
    balance: number | null
    /** Extra helper line under the price (e.g. "Fill 2 more slots"). */
    hint?: ReactNode
    /** The action button(s). */
    children: ReactNode
}

/** An action in the bottom bar: its price summary above its button. */
export function ToolAction({ label, cost, balance, hint, children }: ToolActionProps) {
    return (
        <div className="flex min-w-0 flex-col items-stretch gap-1 sm:items-end" data-testid="tool-action">
            <PriceSummary label={label} cost={cost} balance={balance} />
            {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
            {children}
        </div>
    )
}
