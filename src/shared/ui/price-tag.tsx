import { Zap } from 'lucide-react'
import { formatCredits } from '@/shared/lib/format/credits'
import { cn } from '@/shared/lib/css/utils'

/**
 * The one price badge of the app: "Free" or "⚡ N", placed on every action that costs credits
 * (and on free ones that sit next to paid ones). Readable on filled and outline buttons.
 */
export function PriceTag({ cost, className }: { cost: number; className?: string }) {
    const free = cost <= 0
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-0.5 rounded-full border border-current/25 px-1.5 text-[11px] leading-4 font-semibold tabular-nums',
                className
            )}
            aria-label={free ? 'Free' : `${formatCredits(cost)} credits`}
            data-testid="price-tag"
            data-cost={free ? 0 : cost}
        >
            {free ? (
                'Free'
            ) : (
                <>
                    <Zap className="size-3" aria-hidden />
                    {formatCredits(cost)}
                </>
            )}
        </span>
    )
}
