'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, ChevronDown, Loader2, RefreshCw, Sparkles, Zap } from 'lucide-react'
import type { CanvasDocument, CanvasImageElement } from '@/entities/canvas'
import { Button } from '@/shared/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/collapsible'
import { Label } from '@/shared/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'
import { cn } from '@/shared/lib/css/utils'
import type { UseCanvasRedesignResult } from '../../model/use-canvas-redesign'
import { artboardAspect, RedesignDocumentPreview } from './redesign-document-preview'

interface RedesignPanelProps {
    redesign: UseCanvasRedesignResult
    document: CanvasDocument
    cost: number
    balance: number
    variantCount: number
    resolveImageSrc?: (element: CanvasImageElement) => string
}

const LOADING_MESSAGES = ['Analyzing your design…', 'Creating alternatives…']
const LOADING_STEP_MS = 2500
const INSTRUCTION_MAX_LENGTH = 500
/** Keeps the large preview from pushing the variant thumbnails below the fold. */
const LARGE_PREVIEW_MAX_HEIGHT = 'min(36vh, 420px)'

function Credits({ cost }: { cost: number }) {
    return (
        <span className="inline-flex items-center gap-0.5 tabular-nums">
            <Zap className="size-3.5" aria-hidden />
            {cost}
            <span className="sr-only"> credits</span>
        </span>
    )
}

function GeneratingState({ document, variantCount }: { document: CanvasDocument; variantCount: number }) {
    const [step, setStep] = useState(0)

    useEffect(() => {
        if (step >= LOADING_MESSAGES.length - 1) return
        const timer = setTimeout(() => setStep((current) => current + 1), LOADING_STEP_MS)
        return () => clearTimeout(timer)
    }, [step])

    return (
        <div role="status" data-testid="canvas-redesign-loading" className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
                <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
                {LOADING_MESSAGES[step]}
            </div>
            <Skeleton
                className="mx-auto w-full rounded-lg"
                style={{ ...artboardAspect(document), maxHeight: LARGE_PREVIEW_MAX_HEIGHT }}
            />
            <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: variantCount }, (_, index) => (
                    <Skeleton key={index} className="rounded-lg" style={artboardAspect(document)} />
                ))}
            </div>
            <p className="text-xs text-muted-foreground">
                This can take up to a minute. You can close this panel and keep working.
            </p>
        </div>
    )
}

/**
 * Non-modal side panel for AI Redesign. Before generating: optional
 * instruction + cost. After: a large preview (toggle against the original),
 * variant thumbnails and a collapsible "Refine" box for a paid regenerate.
 * Nothing changes on the canvas until Apply.
 */
export function RedesignPanel({ redesign, document, cost, balance, variantCount, resolveImageSrc }: RedesignPanelProps) {
    const { state, selectedVariant, documentChanged } = redesign
    const [confirmingApply, setConfirmingApply] = useState(false)
    const [showOriginal, setShowOriginal] = useState(false)
    const [refineOpen, setRefineOpen] = useState(false)
    const generating = state.phase === 'generating'
    const hasResults = state.phase === 'results' && state.variants.length > 0 && selectedVariant !== null
    const insufficient = balance < cost
    const original = state.sourceDocument ?? document

    const selectVariant = (id: string) => {
        setConfirmingApply(false)
        setShowOriginal(false)
        redesign.select(id)
    }

    const handleApply = () => {
        if (documentChanged && !confirmingApply) {
            setConfirmingApply(true)
            return
        }
        setConfirmingApply(false)
        setShowOriginal(false)
        redesign.apply()
    }

    const handleRegenerate = () => {
        setConfirmingApply(false)
        setShowOriginal(false)
        redesign.generate()
    }

    const instructionField = (
        <div className="flex flex-col gap-2">
            <Label htmlFor="canvas-redesign-instruction">What would you like to improve?</Label>
            <textarea
                id="canvas-redesign-instruction"
                data-testid="canvas-redesign-instruction"
                value={state.instruction}
                onChange={(event) => redesign.setInstruction(event.target.value)}
                disabled={generating}
                maxLength={INSTRUCTION_MAX_LENGTH}
                rows={3}
                placeholder="Make it cleaner, more premium, improve text hierarchy…"
                className="min-h-20 w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <p className="text-xs text-muted-foreground">Optional. Leave empty for a general redesign.</p>
        </div>
    )

    return (
        <Sheet open={state.open} onOpenChange={redesign.setOpen} modal={false}>
            <SheetContent
                side="right"
                className="w-full gap-0 sm:max-w-xl"
                data-testid="canvas-redesign-panel"
                // Keep the panel (and its results) open while the user works on the canvas.
                onInteractOutside={(event) => event.preventDefault()}
            >
                <SheetHeader className="border-b border-border pr-12">
                    <SheetTitle className="flex items-center gap-2">
                        <Sparkles className="size-4 text-primary" aria-hidden />
                        AI Redesign
                    </SheetTitle>
                    <SheetDescription>
                        {hasResults && !generating
                            ? 'Pick a direction and apply it. You can undo it afterwards.'
                            : `Get ${variantCount} alternative layouts of your design. Your canvas stays unchanged until you apply one.`}
                    </SheetDescription>
                </SheetHeader>

                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
                    {state.error ? (
                        <div
                            role="alert"
                            data-testid="canvas-redesign-error"
                            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                        >
                            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                            <span>{state.error}</span>
                        </div>
                    ) : null}

                    {generating ? <GeneratingState document={original} variantCount={variantCount} /> : null}

                    {!generating && !hasResults ? (
                        <>
                            {instructionField}
                            <p
                                data-testid="canvas-redesign-cost"
                                className={cn('text-sm', insufficient ? 'text-destructive' : 'text-muted-foreground')}
                            >
                                Uses <span className="font-semibold">{cost} credits</span> for {variantCount} designs.
                                You have {balance}.
                            </p>
                        </>
                    ) : null}

                    {hasResults && !generating ? (
                        <div className="flex flex-col gap-4" data-testid="canvas-redesign-results">
                            <div className="flex flex-col gap-2">
                                <div
                                    role="group"
                                    aria-label="Compare with the original"
                                    className="flex self-start rounded-lg border border-border p-0.5 text-xs"
                                >
                                    <button
                                        type="button"
                                        aria-pressed={showOriginal}
                                        onClick={() => setShowOriginal(true)}
                                        data-testid="canvas-redesign-original"
                                        className={cn(
                                            'rounded-md px-3 py-1',
                                            showOriginal ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                                        )}
                                    >
                                        Original
                                    </button>
                                    <button
                                        type="button"
                                        aria-pressed={!showOriginal}
                                        onClick={() => setShowOriginal(false)}
                                        className={cn(
                                            'max-w-48 truncate rounded-md px-3 py-1',
                                            !showOriginal ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                                        )}
                                    >
                                        {selectedVariant.title}
                                    </button>
                                </div>
                                <RedesignDocumentPreview
                                    document={showOriginal ? original : selectedVariant.document}
                                    resolveImageSrc={resolveImageSrc}
                                    padding={0}
                                    className="w-full rounded-lg bg-muted"
                                    style={{ ...artboardAspect(original), maxHeight: LARGE_PREVIEW_MAX_HEIGHT }}
                                />
                                {!showOriginal && selectedVariant.description ? (
                                    <p className="text-sm text-muted-foreground">{selectedVariant.description}</p>
                                ) : null}
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                {state.variants.map((variant, index) => {
                                    const selected = variant.id === state.selectedId
                                    return (
                                        <button
                                            key={variant.id}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => selectVariant(variant.id)}
                                            data-testid={`canvas-redesign-variant-${index}`}
                                            className={cn(
                                                'flex flex-col overflow-hidden rounded-lg border text-left transition-colors',
                                                selected
                                                    ? 'border-primary ring-2 ring-primary/30'
                                                    : 'border-border hover:border-primary/60'
                                            )}
                                        >
                                            <RedesignDocumentPreview
                                                document={variant.document}
                                                resolveImageSrc={resolveImageSrc}
                                                padding={4}
                                                className="w-full bg-muted"
                                                style={artboardAspect(variant.document)}
                                            />
                                            <span className="truncate px-2 py-1.5 text-xs font-medium">
                                                {variant.title}
                                            </span>
                                        </button>
                                    )
                                })}
                            </div>

                            <Collapsible open={refineOpen} onOpenChange={setRefineOpen}>
                                <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md py-1 text-sm font-medium hover:text-primary">
                                    Refine and regenerate
                                    <ChevronDown
                                        className={cn('size-4 transition-transform', refineOpen && 'rotate-180')}
                                        aria-hidden
                                    />
                                </CollapsibleTrigger>
                                <CollapsibleContent className="pt-2">{instructionField}</CollapsibleContent>
                            </Collapsible>
                        </div>
                    ) : null}

                    {confirmingApply && documentChanged ? (
                        <div
                            role="alert"
                            data-testid="canvas-redesign-changed"
                            className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
                        >
                            Your design changed after these variants were generated. Applying this variant will replace
                            the current design.
                        </div>
                    ) : null}
                </div>

                <SheetFooter className="flex-row flex-wrap justify-end border-t border-border">
                    {state.retryable && !generating ? (
                        <Button type="button" variant="outline" onClick={redesign.retry} data-testid="canvas-redesign-retry">
                            Try again
                        </Button>
                    ) : null}
                    {hasResults && !generating ? (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleRegenerate}
                                title={`New set of ${variantCount} designs · ${cost} credits · You have ${balance}`}
                                data-testid="canvas-redesign-regenerate"
                            >
                                <RefreshCw />
                                Regenerate · <Credits cost={cost} />
                            </Button>
                            <Button
                                type="button"
                                onClick={handleApply}
                                className="max-w-full"
                                data-testid="canvas-redesign-apply"
                            >
                                <span className="truncate">
                                    {confirmingApply ? 'Apply anyway' : `Apply “${selectedVariant.title}”`}
                                </span>
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button type="button" variant="ghost" onClick={() => redesign.setOpen(false)}>
                                {generating ? 'Hide' : 'Cancel'}
                            </Button>
                            <Button
                                type="button"
                                disabled={generating}
                                aria-busy={generating || undefined}
                                onClick={redesign.generate}
                                data-testid="canvas-redesign-generate"
                            >
                                {generating ? <Loader2 className="animate-spin" /> : <Sparkles />}
                                Generate {variantCount} designs · <Credits cost={cost} />
                            </Button>
                        </>
                    )}
                </SheetFooter>
            </SheetContent>
        </Sheet>
    )
}
