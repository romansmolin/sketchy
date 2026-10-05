'use client'

import {
    CANVAS_PRESET_CATEGORY_LABELS,
    CANVAS_PRESETS,
    findCanvasPresetBySize,
    getCanvasPreset,
    type CanvasDocument,
    type CanvasDocumentActions,
    type CanvasPreset,
    type CanvasPresetCategory,
} from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import { ColorField, InspectorSection, inspectorControlClass, SegmentedControl } from './inspector-fields'

const CUSTOM_FORMAT = 'custom'

const PRESET_GROUPS = Object.entries(
    CANVAS_PRESETS.reduce<Partial<Record<CanvasPresetCategory, CanvasPreset[]>>>((groups, preset) => {
        ;(groups[preset.category] ??= []).push(preset)
        return groups
    }, {})
) as Array<[CanvasPresetCategory, CanvasPreset[]]>

const DEFAULT_SOLID_COLOR = '#ffffff'

/** Document colors (content, not UI chrome). */
const BACKGROUND_SWATCHES = ['#ffffff', '#000000', '#f5f5f4', '#fef3c7', '#dbeafe', '#fce7f3', '#dcfce7']

interface DocumentPanelProps {
    document: CanvasDocument
    actions: CanvasDocumentActions
}

export function DocumentPanel({ document, actions }: DocumentPanelProps) {
    const background = document.background
    const solidColor = background.type === 'solid' ? background.color : DEFAULT_SOLID_COLOR

    const setSolid = (color: string) => actions.setBackground({ type: 'solid', color })
    const preset = findCanvasPresetBySize(document)

    return (
        <>
            <InspectorSection title="Artboard">
                <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Format</span>
                    <select
                        className={inspectorControlClass}
                        value={preset?.id ?? CUSTOM_FORMAT}
                        data-testid="canvas-format"
                        onChange={(event) => {
                            const next = getCanvasPreset(event.target.value)
                            if (next) actions.resizeArtboard(next)
                        }}
                    >
                        {preset ? null : (
                            <option value={CUSTOM_FORMAT} disabled>
                                Custom · {document.width} × {document.height}
                            </option>
                        )}
                        {PRESET_GROUPS.map(([category, presets]) => (
                            <optgroup key={category} label={CANVAS_PRESET_CATEGORY_LABELS[category]}>
                                {presets.map((option) => (
                                    <option key={option.id} value={option.id}>
                                        {option.name} · {option.width} × {option.height}
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </label>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex flex-col gap-0.5">
                        <dt className="text-[11px] text-muted-foreground">Width</dt>
                        <dd className="tabular-nums" data-testid="canvas-artboard-width">
                            {document.width} px
                        </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                        <dt className="text-[11px] text-muted-foreground">Height</dt>
                        <dd className="tabular-nums" data-testid="canvas-artboard-height">
                            {document.height} px
                        </dd>
                    </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                    Select a layer on the canvas to edit it, or add text from the toolbar.
                </p>
            </InspectorSection>

            <InspectorSection title="Background">
                <SegmentedControl
                    label="Background type"
                    value={background.type}
                    onChange={(type) =>
                        type === 'transparent' ? actions.setBackground({ type: 'transparent' }) : setSolid(solidColor)
                    }
                    options={[
                        { value: 'transparent', label: 'Transparent', testId: 'canvas-background-transparent' },
                        { value: 'solid', label: 'Solid', testId: 'canvas-background-solid' },
                    ]}
                />
                <ColorField
                    label="Background color"
                    value={solidColor}
                    onChange={setSolid}
                    data-testid="canvas-background-color"
                />
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Background swatches">
                    {BACKGROUND_SWATCHES.map((color) => {
                        const active = background.type === 'solid' && background.color.toLowerCase() === color
                        return (
                            <button
                                key={color}
                                type="button"
                                aria-label={`Background ${color}`}
                                aria-pressed={active}
                                title={color}
                                className={cn(
                                    'size-6 rounded-md border border-border shadow-xs transition-shadow outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                    active && 'ring-2 ring-ring ring-offset-1 ring-offset-background'
                                )}
                                style={{ backgroundColor: color }}
                                onClick={() => setSolid(color)}
                            />
                        )
                    })}
                </div>
            </InspectorSection>
        </>
    )
}
