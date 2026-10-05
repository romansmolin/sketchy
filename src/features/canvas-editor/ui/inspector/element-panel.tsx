'use client'

import { ArrowDown, ArrowUp, Copy, Lock, LockOpen, Trash2 } from 'lucide-react'
import type { CanvasDocumentActions, CanvasElement } from '@/entities/canvas'
import { Button } from '@/shared/ui/button'
import { InspectorSection, NumberField } from './inspector-fields'

interface ElementPanelProps {
    element: CanvasElement
    /** Position of the element in z-order (0 = bottom). */
    index: number
    count: number
    actions: CanvasDocumentActions
    onSelect: (id: string | null) => void
}

export function ElementPanel({ element, index, count, actions, onSelect }: ElementPanelProps) {
    const { id, locked = false } = element
    const update = actions.updateElement

    return (
        <>
            <InspectorSection title="Layout">
                <div className="grid grid-cols-2 gap-2">
                    <NumberField
                        label="X"
                        value={element.x}
                        disabled={locked}
                        onCommit={(x) => update(id, { x })}
                        data-testid="canvas-x"
                    />
                    <NumberField
                        label="Y"
                        value={element.y}
                        disabled={locked}
                        onCommit={(y) => update(id, { y })}
                        data-testid="canvas-y"
                    />
                    <NumberField
                        label="W"
                        value={element.width}
                        min={1}
                        disabled={locked}
                        onCommit={(width) => update(id, { width })}
                        data-testid="canvas-width"
                    />
                    <NumberField
                        label="H"
                        value={element.height}
                        min={1}
                        disabled={locked}
                        onCommit={(height) => update(id, { height })}
                        data-testid="canvas-height"
                    />
                    <NumberField
                        label="Rotation"
                        value={element.rotation}
                        min={-360}
                        max={360}
                        suffix="°"
                        disabled={locked}
                        onCommit={(rotation) => update(id, { rotation })}
                        data-testid="canvas-rotation"
                    />
                </div>

                <label className="flex flex-col gap-1">
                    <span className="flex items-center justify-between text-[11px] text-muted-foreground">
                        Opacity
                        <span className="tabular-nums">{Math.round(element.opacity * 100)}%</span>
                    </span>
                    <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(element.opacity * 100)}
                        data-testid="canvas-opacity"
                        className="h-2 w-full cursor-pointer accent-primary"
                        onChange={(event) => update(id, { opacity: Number(event.target.value) / 100 })}
                    />
                </label>
            </InspectorSection>

            <InspectorSection title="Layer">
                <div className="grid grid-cols-2 gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-pressed={locked}
                        data-testid="canvas-lock"
                        onClick={() => update(id, { locked: !locked })}
                    >
                        {locked ? <Lock /> : <LockOpen />}
                        {locked ? 'Locked' : 'Lock'}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-testid="canvas-duplicate"
                        onClick={() => {
                            const copyId = actions.duplicateElement(id)
                            if (copyId) onSelect(copyId)
                        }}
                    >
                        <Copy />
                        Duplicate
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={index >= count - 1}
                        data-testid="canvas-bring-forward"
                        onClick={() => actions.reorderElement(id, 'forward')}
                    >
                        <ArrowUp />
                        Forward
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={index <= 0}
                        data-testid="canvas-send-backward"
                        onClick={() => actions.reorderElement(id, 'backward')}
                    >
                        <ArrowDown />
                        Backward
                    </Button>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    data-testid="canvas-delete"
                    onClick={() => {
                        actions.removeElement(id)
                        onSelect(null)
                    }}
                >
                    <Trash2 />
                    Delete layer
                </Button>
            </InspectorSection>
        </>
    )
}
