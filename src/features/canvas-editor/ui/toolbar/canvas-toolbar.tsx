'use client'

import {
    Download,
    Loader2,
    Redo2,
    Sparkles,
    Type,
    Undo2,
    WandSparkles,
} from 'lucide-react'
import type { CanvasHistoryControls } from '@/entities/canvas'
import { Button } from '@/shared/ui/button'
import { PriceTag } from '@/shared/ui/price-tag'
import { Separator } from '@/shared/ui/separator'
import { cn } from '@/shared/lib/css/utils'
import type { CanvasSaveStatus, CanvasWorkspaceServices } from '../../model/contracts'
import { CanvasSaveStatusIndicator } from './canvas-save-status'
import { PremiumActionButton } from './premium-action-button'

interface CanvasToolbarProps {
    services: CanvasWorkspaceServices
    saveStatus: CanvasSaveStatus
    history: CanvasHistoryControls
    rendererReady: boolean
    /** An AI redesign request is running. */
    redesignPending: boolean
    onAddText: () => void
    onExportStandard: () => void
    onExportHd: () => void
    onRedesign: () => void
    className?: string
}

export function CanvasToolbar({
    services,
    saveStatus,
    history,
    rendererReady,
    redesignPending,
    onAddText,
    onExportStandard,
    onExportHd,
    onRedesign,
    className,
}: CanvasToolbarProps) {
    const busy = services.pending !== null
    const exportDisabled = busy || !rendererReady

    return (
        <div
            role="toolbar"
            aria-label="Canvas tools"
            className={cn(
                // inline-size containment: the buttons scroll instead of widening the whole page.
                'flex h-12 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-border bg-background px-2 [contain:inline-size] sm:gap-1.5 sm:px-3',
                className
            )}
        >
            <Button type="button" variant="ghost" size="sm" className="max-sm:px-2" data-testid="canvas-add-text" aria-label="Add text" onClick={onAddText}>
                <Type />
                <span className="hidden sm:inline">Add text</span>
            </Button>

            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Undo"
                title="Undo (⌘Z)"
                disabled={!history.canUndo}
                data-testid="canvas-undo"
                onClick={history.undo}
            >
                <Undo2 />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Redo"
                title="Redo (⇧⌘Z)"
                disabled={!history.canRedo}
                data-testid="canvas-redo"
                onClick={history.redo}
            >
                <Redo2 />
            </Button>

            <Separator orientation="vertical" className="mx-1 hidden data-[orientation=vertical]:h-5 sm:block" />

            <PremiumActionButton
                label="Redesign"
                hint={`AI proposes ${services.redesignVariantCount} alternative layouts of your design`}
                icon={<WandSparkles />}
                cost={services.redesignCost}
                balance={services.balance}
                pending={redesignPending}
                disabled={!rendererReady}
                onClick={onRedesign}
                emphasis="primary"
                data-testid="canvas-redesign"
            />



            <div className="ml-auto flex items-center gap-1.5 pl-2">
                <CanvasSaveStatusIndicator status={saveStatus} />

                <Separator orientation="vertical" className="mx-1 hidden data-[orientation=vertical]:h-5 sm:block" />

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="max-sm:px-2"
                    disabled={exportDisabled}
                    aria-busy={services.pending === 'export-standard' || undefined}
                    data-testid="canvas-export-standard"
                    aria-label="Export PNG"
                    onClick={onExportStandard}
                >
                    {services.pending === 'export-standard' ? <Loader2 className="animate-spin" /> : <Download />}
                    <span className="hidden sm:inline">Export PNG</span>
                    {/* Sits next to the paid HD export: make the difference explicit. */}
                    <PriceTag cost={0} />
                </Button>

                <PremiumActionButton
                    label="HD"
                    hint={`Export PNG at ${services.hdPixelRatio}× resolution`}
                    icon={<Sparkles />}
                    cost={services.hdExportCost}
                    balance={services.balance}
                    pending={services.pending === 'export-hd'}
                    disabled={exportDisabled}
                    onClick={onExportHd}
                    data-testid="canvas-export-hd"
                />
            </div>
        </div>
    )
}
