'use client'

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import { Calendar } from '@/shared/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'

type DatePickerProps = {
    id?: string
    'data-testid'?: string
    'aria-label'?: string
    value: string
    onChange: (value: string) => void
    min?: string
    max?: string
}

export function DatePicker({ value, onChange, min, max, ...props }: DatePickerProps) {
    const [open, setOpen] = useState(false)
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button type="button" variant="outline" {...props}
                    className={cn('w-full min-w-40 justify-start text-left font-normal', !value && 'text-muted-foreground')}>
                    <CalendarIcon />
                    {value ? format(parseISO(value), 'dd.MM.yyyy') : 'Pick a date'}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={value ? parseISO(value) : undefined}
                    disabled={[
                        ...(min ? [{ before: parseISO(min) }] : []),
                        ...(max ? [{ after: parseISO(max) }] : []),
                    ]}
                    onSelect={(date) => {
                        if (date) {
                            onChange(format(date, 'yyyy-MM-dd'))
                            setOpen(false)
                        }
                    }} />
            </PopoverContent>
        </Popover>
    )
}
