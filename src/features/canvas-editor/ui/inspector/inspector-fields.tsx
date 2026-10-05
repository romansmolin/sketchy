'use client'

import { useState, type ReactNode } from 'react'
import { cn } from '@/shared/lib/css/utils'

export function InspectorSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-3 border-b border-border px-4 py-4 last:border-b-0">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
            {children}
        </section>
    )
}

export const inspectorControlClass =
    'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30'

interface NumberFieldProps {
    label: string
    value: number
    onCommit: (value: number) => void
    min?: number
    max?: number
    /** Short unit hint rendered inside the field (e.g. "°"). */
    suffix?: string
    disabled?: boolean
    'data-testid'?: string
}

/**
 * Integer input that keeps a local draft while focused and commits on
 * blur / Enter. Escape reverts. Invalid input reverts to the current value.
 */
export function NumberField({
    label,
    value,
    onCommit,
    min,
    max,
    suffix,
    disabled,
    'data-testid': testId,
}: NumberFieldProps) {
    const [draft, setDraft] = useState<string | null>(null)
    const display = draft ?? String(Math.round(value))

    const commit = () => {
        if (draft === null) return
        setDraft(null)
        const parsed = Number(draft.trim())
        if (draft.trim() === '' || !Number.isFinite(parsed)) return
        let next = Math.round(parsed)
        if (min !== undefined) next = Math.max(min, next)
        if (max !== undefined) next = Math.min(max, next)
        if (next !== Math.round(value)) onCommit(next)
    }

    return (
        <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] text-muted-foreground">{label}</span>
            <span className="relative">
                <input
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={min}
                    max={max}
                    value={display}
                    disabled={disabled}
                    data-testid={testId}
                    className={cn(inspectorControlClass, 'tabular-nums', suffix && 'pr-5')}
                    onChange={(event) => setDraft(event.target.value)}
                    onBlur={commit}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault()
                            commit()
                        } else if (event.key === 'Escape') {
                            setDraft(null)
                        }
                    }}
                />
                {suffix ? (
                    <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
                        {suffix}
                    </span>
                ) : null}
            </span>
        </label>
    )
}

interface ColorFieldProps {
    label: string
    value: string
    onChange: (value: string) => void
    disabled?: boolean
    'data-testid'?: string
}

export function ColorField({ label, value, onChange, disabled, 'data-testid': testId }: ColorFieldProps) {
    return (
        <label className="flex items-center gap-2">
            <input
                type="color"
                value={value}
                disabled={disabled}
                data-testid={testId}
                aria-label={label}
                className="size-8 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                onChange={(event) => onChange(event.target.value)}
            />
            <span className="text-sm text-muted-foreground uppercase tabular-nums">{value}</span>
        </label>
    )
}

interface SegmentedOption<T extends string> {
    value: T
    label: string
    icon?: ReactNode
    testId?: string
}

interface SegmentedControlProps<T extends string> {
    label: string
    value: T
    options: SegmentedOption<T>[]
    onChange: (value: T) => void
    disabled?: boolean
    /** Show only icons (labels become accessible names). */
    iconOnly?: boolean
}

export function SegmentedControl<T extends string>({
    label,
    value,
    options,
    onChange,
    disabled,
    iconOnly,
}: SegmentedControlProps<T>) {
    return (
        <div role="group" aria-label={label} className="flex rounded-md border border-input p-0.5">
            {options.map((option) => {
                const active = option.value === value
                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        aria-label={iconOnly ? option.label : undefined}
                        title={iconOnly ? option.label : undefined}
                        disabled={disabled}
                        data-testid={option.testId}
                        className={cn(
                            'inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-sm px-2 text-xs font-medium transition-colors disabled:opacity-50 [&_svg]:size-3.5',
                            active
                                ? 'bg-accent text-accent-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                        onClick={() => onChange(option.value)}
                    >
                        {option.icon}
                        {iconOnly ? null : option.label}
                    </button>
                )
            })}
        </div>
    )
}

interface RangeFieldProps {
    label: string
    value: number
    min: number
    max: number
    step?: number
    /** Formats the value shown next to the label. */
    format?: (value: number) => string
    onChange: (value: number) => void
    disabled?: boolean
    'data-testid'?: string
}

/** Native range slider with its label and current value (same look as the opacity slider). */
export function RangeField({
    label,
    value,
    min,
    max,
    step = 1,
    format = (current) => String(Math.round(current)),
    onChange,
    disabled,
    'data-testid': testId,
}: RangeFieldProps) {
    return (
        <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between text-[11px] text-muted-foreground">
                {label}
                <span className="tabular-nums">{format(value)}</span>
            </span>
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                disabled={disabled}
                data-testid={testId}
                className="h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                onChange={(event) => onChange(Number(event.target.value))}
            />
        </label>
    )
}
