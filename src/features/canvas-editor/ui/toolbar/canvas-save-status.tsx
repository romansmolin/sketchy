import { AlertCircle, Check, Loader2 } from 'lucide-react'
import { cn } from '@/shared/lib/css/utils'
import type { CanvasSaveStatus } from '../../model/contracts'

const LABELS: Record<CanvasSaveStatus, string> = {
    idle: 'Saved',
    saving: 'Saving…',
    saved: 'Saved',
    error: "Couldn't save",
}

export function CanvasSaveStatusIndicator({ status }: { status: CanvasSaveStatus }) {
    return (
        <span
            role="status"
            aria-live="polite"
            data-testid="canvas-save-status"
            data-status={status}
            className={cn(
                'inline-flex items-center gap-1.5 text-xs whitespace-nowrap',
                status === 'error' ? 'text-destructive' : 'text-muted-foreground',
                // Phones have little toolbar room: only show progress and problems there.
                (status === 'idle' || status === 'saved') && 'max-sm:sr-only'
            )}
        >
            {status === 'saving' ? (
                <Loader2 className="size-3.5 animate-spin" />
            ) : status === 'error' ? (
                <AlertCircle className="size-3.5" />
            ) : (
                <Check className="size-3.5" />
            )}
            {/* Icon-only on phones unless something needs attention. */}
            <span className={status === 'error' ? undefined : 'sr-only sm:not-sr-only'}>{LABELS[status]}</span>
        </span>
    )
}
