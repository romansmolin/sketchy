'use client'

import type { ReactNode } from 'react'
import { Loader2, Sparkles, Zap } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import { cn } from '@/shared/lib/css/utils'

interface PremiumActionButtonProps {
    label: string
    /** Longer explanation shown in the tooltip. */
    hint: string
    icon?: ReactNode
    cost: number
    balance: number
    pending: boolean
    disabled: boolean
    onClick: () => void
    /** Keep the label visible on narrow screens (default hides it below `sm`). */
    alwaysShowLabel?: boolean
    /** `primary` marks the headline AI action of a toolbar. */
    emphasis?: 'default' | 'primary'
    className?: string
    'data-testid'?: string
}

/**
 * Compact paid action: icon + label + credit cost chip. When the balance is
 * too low the button stays clickable (the page shows the buy-credits flow)
 * but the cost is rendered in a warning style.
 */
export function PremiumActionButton({
    label,
    hint,
    icon,
    cost,
    balance,
    pending,
    disabled,
    onClick,
    alwaysShowLabel = false,
    emphasis = 'default',
    className,
    'data-testid': testId,
}: PremiumActionButtonProps) {
    const insufficient = balance < cost
    const primary = emphasis === 'primary'

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    type="button"
                    variant={primary ? 'default' : 'outline'}
                    size="sm"
                    className={cn('gap-1.5 max-sm:gap-1 max-sm:px-2', primary && 'shadow-sm', className)}
                    disabled={disabled}
                    aria-busy={pending || undefined}
                    // The label is hidden on phones; keep an explicit accessible name.
                    aria-label={`${label}, ${cost} ${cost === 1 ? 'credit' : 'credits'}`}
                    data-testid={testId}
                    data-insufficient={insufficient || undefined}
                    onClick={onClick}
                >
                    {pending ? <Loader2 className="animate-spin" /> : (icon ?? <Sparkles />)}
                    <span className={alwaysShowLabel ? undefined : 'hidden sm:inline'}>{label}</span>
                    <span
                        className={cn(
                            'ml-auto inline-flex items-center gap-0.5 rounded px-1 text-[11px] leading-4 font-medium tabular-nums',
                            insufficient
                                ? primary
                                    ? 'bg-destructive text-white'
                                    : 'bg-destructive/10 text-destructive'
                                : primary
                                  ? 'bg-primary-foreground/20 text-primary-foreground'
                                  : 'bg-primary/10 text-primary'
                        )}
                    >
                        {/* Same credit glyph as the balance, so the number reads as a price on phones too. */}
                        <Zap className="size-3!" aria-hidden />
                        {cost}
                        <span className="sr-only sm:not-sr-only"> {cost === 1 ? 'credit' : 'credits'}</span>
                    </span>
                </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
                {hint} · {cost} credits
                {insufficient ? ` (you have ${balance})` : ''}
            </TooltipContent>
        </Tooltip>
    )
}
