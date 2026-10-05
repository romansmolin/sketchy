'use client'

import { AlignCenter, AlignLeft, AlignRight, Bold, CaseSensitive, CaseUpper, ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
    CANVAS_FONT_FAMILIES,
    CANVAS_TEXT_STYLE_LIMITS,
    TEXT_STYLE_PRESETS,
    type CanvasDocumentActions,
    type CanvasFontFamily,
    type CanvasTextAlign,
    type CanvasTextElement,
    type CanvasTextTransform,
} from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/collapsible'
import {
    ColorField,
    InspectorSection,
    NumberField,
    RangeField,
    SegmentedControl,
    inspectorControlClass,
} from './inspector-fields'

const MIN_FONT_SIZE = 8
const MAX_FONT_SIZE = 400
const { strokeWidth, shadowBlur, shadowOffset, backgroundPadding, backgroundRadius } = CANVAS_TEXT_STYLE_LIMITS

const percent = (value: number) => `${Math.round(value * 100)}%`

/** A text style that is either off (absent from the document) or on with its fields shown. */
function StyleToggle({
    title,
    enabled,
    onToggle,
    testId,
    children,
}: {
    title: string
    enabled: boolean
    onToggle: (enabled: boolean) => void
    testId: string
    children: ReactNode
}) {
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">{title}</span>
                <div className="w-24">
                    <SegmentedControl<'off' | 'on'>
                        label={title}
                        value={enabled ? 'on' : 'off'}
                        onChange={(value) => onToggle(value === 'on')}
                        options={[
                            { value: 'off', label: 'Off' },
                            { value: 'on', label: 'On', testId },
                        ]}
                    />
                </div>
            </div>
            {enabled ? children : null}
        </div>
    )
}

interface TextPanelProps {
    element: CanvasTextElement
    actions: CanvasDocumentActions
}

export function TextPanel({ element, actions }: TextPanelProps) {
    const { id } = element
    const update = actions.updateElement
    const bold = element.fontWeight === 700
    const { stroke, shadow, background, fontSize } = element
    // Collapsed unless the text already has an effect (the panel is keyed by element id).
    const [effectsOpen, setEffectsOpen] = useState(!!(stroke || shadow || background))

    return (
        <>
            <InspectorSection title="Text">
                <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Style</span>
                    <div className="grid grid-cols-4 gap-1.5">
                        {TEXT_STYLE_PRESETS.map((preset) => (
                            <Button
                                key={preset.id}
                                type="button"
                                variant="outline"
                                size="xs"
                                data-testid={`canvas-text-preset-${preset.id}`}
                                onClick={() => update(id, preset.patch(element))}
                            >
                                {preset.label}
                            </Button>
                        ))}
                    </div>
                </div>

                <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Content</span>
                    <textarea
                        rows={3}
                        value={element.text}
                        data-testid="canvas-text-content"
                        className={cn(inspectorControlClass, 'h-auto min-h-16 resize-y py-1.5')}
                        onChange={(event) => update(id, { text: event.target.value })}
                    />
                </label>

                <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Font</span>
                    <select
                        value={element.fontFamily}
                        data-testid="canvas-font-family"
                        className={cn(inspectorControlClass, 'cursor-pointer')}
                        onChange={(event) => update(id, { fontFamily: event.target.value as CanvasFontFamily })}
                    >
                        {CANVAS_FONT_FAMILIES.map((family) => (
                            <option key={family.value} value={family.value}>
                                {family.label}
                            </option>
                        ))}
                    </select>
                </label>

                <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                    <NumberField
                        label="Size"
                        value={element.fontSize}
                        min={MIN_FONT_SIZE}
                        max={MAX_FONT_SIZE}
                        onCommit={(fontSize) => update(id, { fontSize })}
                        data-testid="canvas-font-size"
                    />
                    <button
                        type="button"
                        aria-pressed={bold}
                        aria-label="Bold"
                        title="Bold"
                        data-testid="canvas-font-bold"
                        className={cn(
                            'inline-flex size-8 items-center justify-center rounded-md border border-input transition-colors [&_svg]:size-4',
                            bold ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground'
                        )}
                        onClick={() => update(id, { fontWeight: bold ? 400 : 700 })}
                    >
                        <Bold />
                    </button>
                </div>

                <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Alignment</span>
                    <SegmentedControl<CanvasTextAlign>
                        label="Text alignment"
                        value={element.align}
                        iconOnly
                        onChange={(align) => update(id, { align })}
                        options={[
                            { value: 'left', label: 'Align left', icon: <AlignLeft />, testId: 'canvas-align-left' },
                            {
                                value: 'center',
                                label: 'Align center',
                                icon: <AlignCenter />,
                                testId: 'canvas-align-center',
                            },
                            {
                                value: 'right',
                                label: 'Align right',
                                icon: <AlignRight />,
                                testId: 'canvas-align-right',
                            },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Case</span>
                    <SegmentedControl<CanvasTextTransform>
                        label="Letter case"
                        value={element.textTransform ?? 'none'}
                        onChange={(textTransform) => update(id, { textTransform })}
                        options={[
                            {
                                value: 'none',
                                label: 'As typed',
                                icon: <CaseSensitive />,
                                testId: 'canvas-text-case-none',
                            },
                            {
                                value: 'uppercase',
                                label: 'Uppercase',
                                icon: <CaseUpper />,
                                testId: 'canvas-text-uppercase',
                            },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground">Color</span>
                    <ColorField
                        label="Text color"
                        value={element.fill}
                        onChange={(fill) => update(id, { fill })}
                        data-testid="canvas-text-color"
                    />
                </div>
            </InspectorSection>

            <InspectorSection title="Effects">
                <Collapsible open={effectsOpen} onOpenChange={setEffectsOpen}>
                    <CollapsibleTrigger
                        className="flex w-full items-center justify-between text-sm text-muted-foreground hover:text-foreground"
                        data-testid="canvas-text-effects-toggle"
                    >
                        Outline, shadow, plate
                        <ChevronDown className={cn('size-4 transition-transform', effectsOpen && 'rotate-180')} aria-hidden />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="flex flex-col gap-3 pt-3">
                        <StyleToggle
                            title="Outline"
                            enabled={!!stroke}
                            testId="canvas-text-stroke-on"
                            onToggle={(on) =>
                                update(id, {
                                    stroke: on ? { color: '#000000', width: Math.max(1, Math.round(fontSize * 0.05)) } : null,
                                })
                            }
                        >
                            {stroke ? (
                                <div className="grid grid-cols-[auto_1fr] items-end gap-2">
                                    <ColorField
                                        label="Outline color"
                                        value={stroke.color}
                                        onChange={(color) => update(id, { stroke: { ...stroke, color } })}
                                    />
                                    <NumberField
                                        label="Width"
                                        value={stroke.width}
                                        min={0}
                                        max={strokeWidth}
                                        onCommit={(width) => update(id, { stroke: { ...stroke, width } })}
                                        data-testid="canvas-text-stroke-width"
                                    />
                                </div>
                            ) : null}
                        </StyleToggle>

                        <StyleToggle
                            title="Shadow"
                            enabled={!!shadow}
                            testId="canvas-text-shadow-on"
                            onToggle={(on) =>
                                update(id, {
                                    shadow: on
                                        ? {
                                              color: '#000000',
                                              blur: Math.round(fontSize * 0.1),
                                              offsetX: 0,
                                              offsetY: Math.round(fontSize * 0.04),
                                              opacity: 0.5,
                                          }
                                        : null,
                                })
                            }
                        >
                            {shadow ? (
                                <>
                                    <ColorField
                                        label="Shadow color"
                                        value={shadow.color}
                                        onChange={(color) => update(id, { shadow: { ...shadow, color } })}
                                    />
                                    <div className="grid grid-cols-3 gap-2">
                                        <NumberField
                                            label="Blur"
                                            value={shadow.blur}
                                            min={0}
                                            max={shadowBlur}
                                            onCommit={(blur) => update(id, { shadow: { ...shadow, blur } })}
                                        />
                                        <NumberField
                                            label="X"
                                            value={shadow.offsetX}
                                            min={-shadowOffset}
                                            max={shadowOffset}
                                            onCommit={(offsetX) => update(id, { shadow: { ...shadow, offsetX } })}
                                        />
                                        <NumberField
                                            label="Y"
                                            value={shadow.offsetY}
                                            min={-shadowOffset}
                                            max={shadowOffset}
                                            onCommit={(offsetY) => update(id, { shadow: { ...shadow, offsetY } })}
                                        />
                                    </div>
                                    <RangeField
                                        label="Opacity"
                                        value={shadow.opacity}
                                        min={0}
                                        max={1}
                                        step={0.01}
                                        format={percent}
                                        onChange={(opacity) => update(id, { shadow: { ...shadow, opacity } })}
                                    />
                                </>
                            ) : null}
                        </StyleToggle>

                        <StyleToggle
                            title="Plate"
                            enabled={!!background}
                            testId="canvas-text-plate-on"
                            onToggle={(on) =>
                                update(id, {
                                    background: on
                                        ? {
                                              color: '#000000',
                                              opacity: 0.6,
                                              padding: Math.round(fontSize * 0.25),
                                              radius: Math.round(fontSize * 0.15),
                                          }
                                        : null,
                                })
                            }
                        >
                            {background ? (
                                <>
                                    <ColorField
                                        label="Plate color"
                                        value={background.color}
                                        onChange={(color) => update(id, { background: { ...background, color } })}
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <NumberField
                                            label="Padding"
                                            value={background.padding}
                                            min={0}
                                            max={backgroundPadding}
                                            onCommit={(padding) => update(id, { background: { ...background, padding } })}
                                        />
                                        <NumberField
                                            label="Radius"
                                            value={background.radius}
                                            min={0}
                                            max={backgroundRadius}
                                            onCommit={(radius) => update(id, { background: { ...background, radius } })}
                                        />
                                    </div>
                                    <RangeField
                                        label="Opacity"
                                        value={background.opacity}
                                        min={0}
                                        max={1}
                                        step={0.01}
                                        format={percent}
                                        onChange={(opacity) => update(id, { background: { ...background, opacity } })}
                                    />
                                </>
                            ) : null}
                        </StyleToggle>
                    </CollapsibleContent>
                </Collapsible>
            </InspectorSection>
        </>
    )
}
