'use client'

import { Download, Loader2, Sparkles } from 'lucide-react'
import { CollagePreview, CollageSettings, useCollage } from '@/features/collage'
import { useCreditBalance } from '@/features/credit-balance'
import { COLLAGE_COST_CREDITS, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import { Button } from '@/shared/ui/button'
import { PriceTag, ToolAction, ToolShell } from '@/widgets/tool-shell'

export const CollagePage = () => {
    const collage = useCollage()
    const { balance, isLoaded } = useCreditBalance()
    const shownBalance = isLoaded ? balance : null
    const isLayout = collage.preset.kind === 'layout'

    return (
        <ToolShell
            title="Collage"
            description="Pick a layout and add your photos, or let AI blend them into one image."
            balance={shownBalance}
            data-testid="collage-page"
            settings={<CollageSettings {...collage} />}
            preview={<CollagePreview {...collage} />}
            actions={
                isLayout ? (
                    <ToolAction
                        label="Download collage"
                        cost={0}
                        balance={shownBalance}
                        hint={
                            <span data-testid="collage-download-hint">
                                {collage.emptySlotCount > 0
                                    ? `Fill ${collage.emptySlotCount} more ${collage.emptySlotCount === 1 ? 'slot' : 'slots'} to download.`
                                    : 'JPEG, 2048 px on the long side.'}
                            </span>
                        }
                    >
                        <Button onClick={collage.download} disabled={!collage.canDownload} data-testid="collage-download">
                            {collage.isExporting ? <Loader2 className="animate-spin" /> : <Download />}
                            {collage.isExporting ? 'Preparing collage...' : 'Download collage'}
                            <PriceTag cost={0} />
                        </Button>
                    </ToolAction>
                ) : (
                    <ToolAction
                        label="AI collage"
                        cost={COLLAGE_COST_CREDITS}
                        balance={shownBalance}
                        hint={
                            collage.photos.length > 0 && collage.photos.length < MIN_COLLAGE_IMAGES
                                ? `Add at least ${MIN_COLLAGE_IMAGES} photos to continue.`
                                : undefined
                        }
                    >
                        <Button onClick={collage.submit} disabled={!collage.canSubmit} data-testid="collage-submit">
                            {collage.isSubmitting ? <Loader2 className="animate-spin" /> : <Sparkles />}
                            {collage.isSubmitting ? 'Creating collage...' : 'Create collage'}
                            <PriceTag cost={COLLAGE_COST_CREDITS} />
                        </Button>
                    </ToolAction>
                )
            }
        />
    )
}
