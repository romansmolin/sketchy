'use client'

import { ImageIcon, LayoutTemplate, Type } from 'lucide-react'
import type { CanvasDocument, CanvasDocumentActions, CanvasElement } from '@/entities/canvas'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/css/utils'
import type { CanvasWorkspaceServices } from '../../model/contracts'
import { DocumentPanel } from './document-panel'
import { ElementPanel } from './element-panel'
import { ImagePanel } from './image-panel'
import { TextPanel } from './text-panel'

interface CanvasInspectorProps {
    document: CanvasDocument
    actions: CanvasDocumentActions
    services: CanvasWorkspaceServices
    selectedElement: CanvasElement | null
    onSelect: (id: string | null) => void
    /** The selected image is in reposition (pan-inside-frame) mode. */
    repositioning: boolean
    onToggleReposition: () => void
    onRemoveBackground: () => void
    className?: string
}

export function CanvasInspector({
    document,
    actions,
    services,
    selectedElement,
    onSelect,
    repositioning,
    onToggleReposition,
    onRemoveBackground,
    className,
}: CanvasInspectorProps) {
    const index = selectedElement ? document.elements.findIndex((element) => element.id === selectedElement.id) : -1

    return (
        <aside
            aria-label="Inspector"
            data-testid="canvas-inspector"
            data-selection={selectedElement?.type ?? 'document'}
            className={cn('flex flex-col overflow-y-auto border-border bg-background', className)}
        >
            <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-4">
                {selectedElement?.type === 'text' ? (
                    <Type className="size-4 text-muted-foreground" />
                ) : selectedElement?.type === 'image' ? (
                    <ImageIcon className="size-4 text-muted-foreground" />
                ) : (
                    <LayoutTemplate className="size-4 text-muted-foreground" />
                )}
                <h2 className="text-sm font-medium">
                    {selectedElement?.type === 'text' ? 'Text' : selectedElement?.type === 'image' ? 'Image' : 'Document'}
                </h2>
                {selectedElement ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="ml-auto text-muted-foreground"
                        onClick={() => onSelect(null)}
                    >
                        Deselect
                    </Button>
                ) : null}
            </header>

            {selectedElement ? (
                // Keyed by id so field drafts never leak between elements.
                <div key={selectedElement.id} className="flex flex-col">
                    {selectedElement.type === 'text' ? (
                        <TextPanel element={selectedElement} actions={actions} />
                    ) : (
                        <ImagePanel
                            element={selectedElement}
                            document={document}
                            actions={actions}
                            services={services}
                            repositioning={repositioning}
                            onToggleReposition={onToggleReposition}
                            onRemoveBackground={onRemoveBackground}
                        />
                    )}
                    <ElementPanel
                        element={selectedElement}
                        index={index}
                        count={document.elements.length}
                        actions={actions}
                        onSelect={onSelect}
                    />
                </div>
            ) : (
                <DocumentPanel document={document} actions={actions} />
            )}
        </aside>
    )
}
