'use client'

import { Loader2 } from 'lucide-react'
import { useCallback } from 'react'
import { generateCreativeSeries, projectVersionImageUrl, type CanvasImageElement } from '@/entities/canvas'
import { InsufficientCreditsModal, isInsufficientCredits, useCanvasExport } from '@/features/canvas-editor'
import { useCreditBalance } from '@/features/credit-balance'
import {
    SocialFormatsPreview,
    SocialFormatsSettings,
    toolHref,
    useProjectImages,
    useSocialFormats,
    type CreativeSeriesOutcome,
    type CreativeSeriesRequest,
    type FormatsToolDefinition,
} from '@/features/social-tools'
import { apiErrorMessage, apiErrorStatus } from '@/shared/api/client/api-error-message'
import { CANVAS_SERIES_COST_PER_FORMAT_CREDITS } from '@/shared/config/canvas-pricing.config'
import { Button } from '@/shared/ui/button'
import { PriceTag, ToolAction, ToolShell } from '@/widgets/tool-shell'

export function SocialFormatsPage({ tool, projectId }: { tool: FormatsToolDefinition; projectId: string }) {
    const { status, error, images } = useProjectImages(projectId)
    const { balance, isLoaded, refreshBalance } = useCreditBalance()
    const shownBalance = isLoaded ? balance : null
    const exporter = useCanvasExport({ projectId, onCharged: () => void refreshBalance() })
    const { openInsufficient } = exporter

    const resolveImageSrc = useCallback(
        (element: CanvasImageElement) =>
            element.source.kind === 'project-version'
                ? projectVersionImageUrl(projectId, element.source.versionId)
                : element.src,
        [projectId]
    )

    const generate = useCallback(
        async ({ headline, ...request }: CreativeSeriesRequest): Promise<CreativeSeriesOutcome> => {
            try {
                const result = await generateCreativeSeries(projectId, {
                    ...request,
                    texts: request.templateId && headline.trim() ? { headline: headline.trim() } : undefined,
                })
                void refreshBalance()
                return { ok: true, canvases: result.canvases }
            } catch (seriesError) {
                const errorStatus = apiErrorStatus(seriesError)
                if (isInsufficientCredits(seriesError)) {
                    openInsufficient()
                    return { ok: false, retryable: false, message: null }
                }
                if (errorStatus === 409) {
                    return { ok: false, retryable: true, message: 'Your series is still being created. Try again in a moment.' }
                }
                // Unknown outcome: the same request id may be resent — the server never charges twice for it.
                if (errorStatus === undefined || (errorStatus >= 500 && errorStatus !== 502)) {
                    return {
                        ok: false,
                        retryable: true,
                        message: 'Connection problem while creating. Try again — you will not be charged twice.',
                    }
                }
                return {
                    ok: false,
                    retryable: false,
                    message: apiErrorMessage(seriesError) ?? 'Could not create the series. You were not charged.',
                }
            }
        },
        [projectId, refreshBalance, openInsufficient]
    )

    const formats = useSocialFormats({ images, generate })

    const count = formats.presetIds.length
    const cost = count * CANVAS_SERIES_COST_PER_FORMAT_CREDITS
    const generating = formats.phase.name === 'generating'

    return (
        <ToolShell
            title={tool.title}
            description={tool.description}
            backHref={toolHref('formats')}
            balance={shownBalance}
            data-testid="social-formats-page"
            settings={
                status === 'ready' ? (
                    <SocialFormatsSettings
                        state={formats}
                        images={images}
                        costPerFormat={CANVAS_SERIES_COST_PER_FORMAT_CREDITS}
                    />
                ) : (
                    <p role={status === 'error' ? 'alert' : 'status'} className="text-sm text-muted-foreground">
                        {status === 'error' ? error : 'Loading…'}
                    </p>
                )
            }
            preview={
                <>
                    <SocialFormatsPreview
                        state={formats}
                        projectId={projectId}
                        exportPending={exporter.pending !== null}
                        resolveImageSrc={resolveImageSrc}
                        exportPng={(renderer, name) => void exporter.exportStandard(renderer, name)}
                    />
                    {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
                </>
            }
            actions={
                formats.phase.name === 'results' ? (
                    <Button variant="outline" onClick={formats.reset}>
                        Create another series
                    </Button>
                ) : (
                    <ToolAction label={`${count} creative${count === 1 ? '' : 's'}`} cost={cost} balance={shownBalance}>
                        <Button
                            disabled={!formats.canGenerate || status !== 'ready'}
                            onClick={() => void formats.run()}
                            data-testid="social-formats-generate"
                        >
                            {generating ? <Loader2 className="animate-spin" /> : null}
                            {generating ? 'Creating…' : `Create ${count} creative${count === 1 ? '' : 's'}`}
                            <PriceTag cost={cost} />
                        </Button>
                    </ToolAction>
                )
            }
        />
    )
}
