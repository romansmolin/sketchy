import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from './format-relative-time'

const now = new Date('2026-10-05T12:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

describe('formatRelativeTime', () => {
    it('uses short relative labels for recent times', () => {
        expect(formatRelativeTime(ago(20_000), now)).toBe('just now')
        expect(formatRelativeTime(ago(5 * 60_000), now)).toBe('5m ago')
        expect(formatRelativeTime(ago(3 * 3_600_000), now)).toBe('3h ago')
        expect(formatRelativeTime(ago(2 * 86_400_000), now)).toBe('2d ago')
    })

    it('shows the date after a week', () => {
        expect(formatRelativeTime('2026-09-28T09:00:00Z', now)).toBe('Sep 28')
    })

    it('treats future or invalid dates as now / empty', () => {
        expect(formatRelativeTime(new Date(now.getTime() + 60_000).toISOString(), now)).toBe('just now')
        expect(formatRelativeTime('not a date', now)).toBe('')
    })
})
