'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Download, Loader2, Redo2, Sparkles, SquarePen, Undo2 } from 'lucide-react'
import { Suspense, useCallback, useState } from 'react'
import { projectVersionImageUrl, useProjectCanvas, type CanvasImageElement } from '@/entities/canvas'
import {
    CanvasSaveStatusIndicator,
    InsufficientCreditsModal,
    RedesignDocumentPreview,
    useCanvasExport,
    useCanvasHistoryKeyboard,
    type CanvasRendererApi,
} from '@/features/canvas-editor'
import { useCreditBalance } from '@/features/credit-balance'
import { isToolDocument, TemplateToolForm, toolHref, type TemplateToolDefinition } from '@/features/social-tools'
import { CANVAS_HD_EXPORT_COST_CREDITS } from '@/shared/config/canvas-pricing.config'
import { Button } from '@/shared/ui/button'
import { PriceTag, ToolAction, ToolShell } from '@/widgets/tool-shell'

interface TemplateToolPageProps {
    tool: TemplateToolDefinition
    projectId: string
}

export function TemplateToolPage(props: TemplateToolPageProps) {
    // useSearchParams needs a Suspense boundary.
    return (
        <Suspense fallback={<ToolLoading />}>
            <TemplateToolPageContent {...props} />
        </Suspense>
    )
}

function TemplateToolPageContent({ tool, projectId }: TemplateToolPageProps) {
    const searchParams = useSearchParams()
    const project = useProjectCanvas(projectId, { initialCanvasId: searchParams.get('canvas') })
    const { document, actions, history, activeCanvasId } = project
    const { balance, isLoaded, refreshBalance } = useCreditBalance()
    const shownBalance = isLoaded ? balance : null
    const exporter = useCanvasExport({ projectId, onCharged: () => void refreshBalance() })
    const [renderer, setRenderer] = useState<CanvasRendererApi | null>(null)
    useCanvasHistoryKeyboard(history)

    const resolveImageSrc = useCallback(
        (element: CanvasImageElement) =>
            element.source.kind === 'project-version'
                ? projectVersionImageUrl(projectId, element.source.versionId)
                : element.src,
        [projectId]
    )

    const editorHref = `/editor/${projectId}/canvas${activeCanvasId ? `?canvas=${activeCanvasId}` : ''}`
    const name = project.canvases.find((canvas) => canvas.id === activeCanvasId)?.name ?? tool.title

    if (project.status === 'loading') return <ToolLoading />
    if (project.status === 'error' || !document) {
        return (
            <div role="alert" data-testid="canvas-error" className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
                {project.error ?? 'Could not load the design'}
            </div>
        )
    }

    if (!isToolDocument(document, tool)) {
        return (
            <ToolShell
                title={tool.title}
                description={tool.description}
                backHref={toolHref(tool.id)}
                balance={shownBalance}
                data-testid="social-tool"
                settings={<p className="text-sm text-muted-foreground">Nothing to edit here.</p>}
                preview={
                    <div
                        className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
                        data-testid="social-tool-foreign"
                    >
                        <p className="text-sm text-muted-foreground">This design wasn&apos;t made with the {tool.title}.</p>
                        <div className="flex gap-2">
                            <Button asChild variant="outline"><Link href={editorHref}>Open in editor</Link></Button>
                            <Button asChild><Link href={toolHref(tool.id)}>Start new</Link></Button>
                        </div>
                    </div>
                }
            />
        )
    }

    const images = project.images.map((image) => ({
        versionId: image.versionId,
        previewUrl: projectVersionImageUrl(projectId, image.versionId),
    }))

    return (
        <ToolShell
            title={tool.title}
            description={tool.description}
            backHref={toolHref(tool.id)}
            balance={shownBalance}
            data-testid="social-tool"
            headerActions={
                <>
                    <CanvasSaveStatusIndicator status={project.saveStatus} />
                    <Button variant="ghost" size="icon-sm" aria-label="Undo" disabled={!history.canUndo} onClick={history.undo}>
                        <Undo2 />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Redo" disabled={!history.canRedo} onClick={history.redo}>
                        <Redo2 />
                    </Button>
                    <Button asChild variant="outline" size="sm">
                        <Link href={editorHref} data-testid="social-tool-open-editor">
                            <SquarePen />
                            Open in editor
                        </Link>
                    </Button>
                </>
            }
            settings={
                <TemplateToolForm
                    tool={tool}
                    document={document}
                    actions={actions}
                    images={images}
                    loadProjectImage={project.loadVersionImage}
                    resolveImageSrc={resolveImageSrc}
                />
            }
            preview={
                <div className="absolute inset-0" data-testid="social-tool-preview">
                    <RedesignDocumentPreview
                        document={document}
                        resolveImageSrc={resolveImageSrc}
                        padding={32}
                        onRendererReady={setRenderer}
                        className="absolute inset-0"
                    />
                    {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
                </div>
            }
            actions={
                <>
                    <ToolAction label="Download PNG" cost={0} balance={shownBalance}>
                        <Button
                            variant="outline"
                            disabled={!renderer || exporter.pending !== null}
                            onClick={() => renderer && void exporter.exportStandard(renderer, name)}
                            data-testid="social-tool-download"
                        >
                            {exporter.pending === 'export-standard' ? <Loader2 className="animate-spin" /> : <Download />}
                            Download PNG
                            <PriceTag cost={0} />
                        </Button>
                    </ToolAction>
                    <ToolAction label="HD export" cost={CANVAS_HD_EXPORT_COST_CREDITS} balance={shownBalance}>
                        <Button
                            disabled={!renderer || exporter.pending !== null}
                            onClick={() => renderer && void exporter.exportHd(renderer, name)}
                            data-testid="social-tool-hd"
                        >
                            {exporter.pending === 'export-hd' ? <Loader2 className="animate-spin" /> : <Sparkles />}
                            Export HD
                            <PriceTag cost={CANVAS_HD_EXPORT_COST_CREDITS} />
                        </Button>
                    </ToolAction>
                </>
            }
        />
    )
}

function ToolLoading() {
    return (
        <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            <span className="sr-only">Loading</span>
        </div>
    )
}
