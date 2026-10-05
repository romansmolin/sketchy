'use client'

import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import type { CanvasDocument } from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import type { CanvasRendererApi, CanvasWorkspaceProps } from '../model/contracts'
import { useCanvasHistoryKeyboard } from '../model/use-canvas-history-keyboard'
import { useCanvasRedesign } from '../model/use-canvas-redesign'
import { useCanvasSelection } from '../model/use-canvas-selection'
import { CanvasStrip } from './canvas-strip/canvas-strip'
import { CanvasInspector } from './inspector/canvas-inspector'
import { RedesignPanel } from './redesign/redesign-panel'
import { CanvasToolbar } from './toolbar/canvas-toolbar'
import { CanvasViewport } from './viewport/canvas-viewport'

/**
 * Design-editor workspace: toolbar, canvas strip, viewport and contextual inspector.
 * Owns UI-only state (selection, renderer handle, open panels); the document lives in
 * the caller and is changed only through `actions`.
 */
export function CanvasWorkspace({
    document,
    actions,
    history,
    saveStatus,
    services,
    canvasSet,
    resolveImageSrc,
    className,
}: CanvasWorkspaceProps) {
    const { selectedId, selectedElement, select } = useCanvasSelection(document)
    const [renderer, setRenderer] = useState<CanvasRendererApi | null>(null)
    // Reposition mode belongs to one image; selecting anything else ends it.
    const [repositionTarget, setRepositionTarget] = useState<string | null>(null)
    const repositioningId =
        repositionTarget !== null && selectedElement?.id === repositionTarget && !selectedElement.locked
            ? repositionTarget
            : null

    useCanvasHistoryKeyboard(history)

    const { applyDocument } = actions
    const { undo } = history
    const handleApplyRedesign = useCallback(
        (next: CanvasDocument) => {
            applyDocument(next)
            select(null)
            toast.success('Redesign applied', { action: { label: 'Undo', onClick: undo } })
        },
        [applyDocument, select, undo]
    )
    const handleRedesignReady = useCallback((open: () => void) => {
        toast.success('Your redesigns are ready', { action: { label: 'View', onClick: open } })
    }, [])

    const redesign = useCanvasRedesign({
        document,
        renderer,
        generateRedesign: services.generateRedesign,
        onApply: handleApplyRedesign,
        onReadyInBackground: handleRedesignReady,
    })

    const selectedImage = selectedElement?.type === 'image' ? selectedElement : null

    const handleAddText = () => select(actions.addText())

    const handleExportStandard = () => {
        if (renderer && services.pending === null) void services.exportStandard(renderer)
    }

    const handleExportHd = () => {
        if (renderer && services.pending === null) void services.exportHd(renderer)
    }

    const handleRemoveBackground = () => {
        if (selectedImage && !selectedImage.locked && services.pending === null) {
            void services.removeBackground(selectedImage)
        }
    }

    return (
        <div className={cn('flex h-full min-h-0 flex-col bg-background', className)} data-testid="canvas-workspace">
            <CanvasToolbar
                services={services}
                saveStatus={saveStatus}
                history={history}
                rendererReady={renderer !== null}
                redesignPending={redesign.state.phase === 'generating'}
                onAddText={handleAddText}
                onExportStandard={handleExportStandard}
                onExportHd={handleExportHd}
                onRedesign={() => redesign.setOpen(true)}
            />
            {/* A single canvas needs no switcher; a creative series adds more. */}
            {canvasSet && canvasSet.canvases.length > 1 ? (
                <CanvasStrip canvasSet={canvasSet} resolveImageSrc={resolveImageSrc} />
            ) : null}
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                <CanvasViewport
                    document={document}
                    selectedId={selectedId}
                    onSelect={select}
                    onChangeElement={actions.updateElement}
                    onSyncTextHeight={actions.syncTextHeight}
                    onDeleteElement={actions.removeElement}
                    repositioningId={repositioningId}
                    resolveImageSrc={resolveImageSrc}
                    onRendererReady={setRenderer}
                    className="min-h-0 min-w-0 flex-1 bg-muted"
                />
                <CanvasInspector
                    document={document}
                    actions={actions}
                    services={services}
                    selectedElement={selectedElement}
                    onSelect={select}
                    repositioning={repositioningId !== null}
                    onToggleReposition={() =>
                        setRepositionTarget((current) => (current === selectedId ? null : selectedId))
                    }
                    onRemoveBackground={handleRemoveBackground}
                    className="max-h-[45%] shrink-0 border-t md:max-h-none md:w-72 md:border-t-0 md:border-l"
                />
            </div>
            <RedesignPanel
                redesign={redesign}
                document={document}
                cost={services.redesignCost}
                balance={services.balance}
                variantCount={services.redesignVariantCount}
                resolveImageSrc={resolveImageSrc}
            />
        </div>
    )
}
