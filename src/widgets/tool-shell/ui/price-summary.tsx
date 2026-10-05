import Link from 'next/link'
import { cn } from '@/shared/lib/css/utils'
import { describePrice, formatCredits } from '../model/price'

interface PriceSummaryProps {
    label: string
    cost: number
    /** Null while the balance is loading. */
    balance: number | null
    className?: string
}

/** One line that says what an action costs and what the balance will be. */
export function PriceSummary({ label, cost, balance, className }: PriceSummaryProps) {
    const state = describePrice(cost, balance)
    return (
        <p
            data-testid="price-summary"
            data-state={state.kind}
            className={cn('text-xs', state.kind === 'insufficient' ? 'text-destructive' : 'text-muted-foreground', className)}
        >
            <span className="font-medium text-foreground">{label}</span>
            {' · '}
            {state.kind === 'free' ? 'Free' : `⚡ ${formatCredits(state.cost)}`}
            {state.kind === 'affordable'
                ? ` · you have ${formatCredits(state.balance)} · after ${formatCredits(state.after)}`
                : null}
            {state.kind === 'insufficient' ? (
                <>
                    {` · you have ${formatCredits(state.balance)} — need ${formatCredits(state.missing)} more · `}
                    <Link href="/wallet" className="font-medium underline underline-offset-2" data-testid="price-top-up">
                        Top up →
                    </Link>
                </>
            ) : null}
        </p>
    )
}
