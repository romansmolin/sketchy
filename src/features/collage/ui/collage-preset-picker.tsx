'use client'

import { Sparkles } from 'lucide-react'
import { cn } from '@/shared/lib/css/utils'
import { computeCollageLayout } from '../model/collage-layout'
import type { CollagePreset } from '../model/collage-presets'

/** Thumbnail width in layout units; rendered in % so it scales with the button. */
const THUMB_UNITS = 100

function PresetThumbnail({ preset }: { preset: CollagePreset }) {
    if (preset.kind === 'ai-blend') {
        return (
            <div className="flex aspect-square w-full items-center justify-center rounded-md bg-primary/10 text-primary">
                <Sparkles className="size-6" aria-hidden />
            </div>
        )
    }

    const layout = computeCollageLayout(preset, THUMB_UNITS)
    return (
        <div className="flex aspect-square w-full items-center justify-center">
            <div
                className="relative rounded-sm bg-background shadow-xs ring-1 ring-border"
                // Fit inside the square: full width for landscape, narrower for portrait sheets.
                style={{
                    aspectRatio: `${layout.width} / ${layout.height}`,
                    width: `${Math.min(1, preset.aspectRatio) * 100}%`,
                }}
            >
                {layout.slots.map((rect, index) => (
                    <span
                        key={index}
                        className="absolute rounded-[2px] bg-muted-foreground/30"
                        style={{
                            left: `${(rect.x / layout.width) * 100}%`,
                            top: `${(rect.y / layout.height) * 100}%`,
                            width: `${(rect.width / layout.width) * 100}%`,
                            height: `${(rect.height / layout.height) * 100}%`,
                        }}
                    />
                ))}
            </div>
        </div>
    )
}

interface CollagePresetPickerProps {
    presets: readonly CollagePreset[]
    activeId: string
    onSelect: (id: string) => void
    disabled?: boolean
}

/** Layout picker: one scrollable row on phones, a grid on larger screens. */
export function CollagePresetPicker({ presets, activeId, onSelect, disabled }: CollagePresetPickerProps) {
    return (
        <div
            role="group"
            aria-label="Collage layout"
            data-testid="collage-presets"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0 lg:grid-cols-3"
        >
            {presets.map((preset) => {
                const active = preset.id === activeId
                const slots = preset.kind === 'layout' ? preset.slots.length : null
                return (
                    <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        disabled={disabled}
                        onClick={() => onSelect(preset.id)}
                        data-testid={`collage-preset-${preset.id}`}
                        className={cn(
                            'flex w-24 shrink-0 flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors disabled:opacity-50 sm:w-auto',
                            active ? 'border-primary bg-primary/5 ring-2 ring-primary/30' : 'border-border hover:border-primary/50'
                        )}
                    >
                        <PresetThumbnail preset={preset} />
                        <span className="truncate text-xs font-medium">{preset.name}</span>
                        <span className="text-[11px] text-muted-foreground">
                            {slots === null ? 'Prompt · AI' : `${slots} photos`}
                        </span>
                    </button>
                )
            })}
        </div>
    )
}
