import Link from 'next/link'
import { Zap } from 'lucide-react'
import { formatCredits } from '../model/price'

/** Header balance; opens the wallet. */
export function BalanceChip({ balance }: { balance: number | null }) {
    return (
        <Link
            href="/wallet"
            title="Your credits — top up"
            data-testid="balance-chip"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors hover:bg-accent"
        >
            <Zap className="size-3.5 text-primary" aria-hidden />
            {balance === null ? '…' : formatCredits(balance)}
        </Link>
    )
}
