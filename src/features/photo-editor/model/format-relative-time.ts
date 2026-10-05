const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Compact age for lists: "just now", "5m ago", "3h ago", "2d ago", then "Sep 28". */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
    const time = new Date(iso).getTime()
    if (Number.isNaN(time)) return ''
    const elapsed = now.getTime() - time
    if (elapsed < MINUTE) return 'just now'
    if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m ago`
    if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`
    if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)}d ago`
    return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}
