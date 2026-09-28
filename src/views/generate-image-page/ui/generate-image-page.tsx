'use client'

import {
    ImageTransformControls,
    ImageTransformResults,
    useImageTransform,
} from '@/features/image-transform'
import { CreditBalanceCard, useCreditBalance } from '@/features/credit-balance'

const RECENT_GENERATIONS_LIMIT = 10

export const GenerateImagePage = () => {
    const { balance, refreshBalance } = useCreditBalance()

    const {
        dropzone,
        file,
        previewUrl,
        selectedStyle,
        setSelectedStyle,
        isProcessing,
        completedGeneration,
        recentGenerations,
        handleTransform,
        handleDownload,
        deleteGeneration,
        downloadGeneration,
    } = useImageTransform({
        recentLimit: RECENT_GENERATIONS_LIMIT,
        onAfterTransform: refreshBalance,
    })

    return (
        <div className="min-h-screen bg-background">
            <div className="container mx-auto px-4 py-8">
                <h1 className="text-4xl font-bold mb-2">Image Transform</h1>
                <p className="text-muted-foreground mb-8">
                    Transform your images with AI-powered styles
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <ImageTransformControls
                        dropzone={dropzone}
                        file={file}
                        previewUrl={previewUrl}
                        selectedStyle={selectedStyle}
                        onStyleSelect={setSelectedStyle}
                        isProcessing={isProcessing}
                        onTransform={handleTransform}
                        creditsSlot={<CreditBalanceCard balance={balance} />}
                        balance={balance}
                    />

                    <ImageTransformResults
                        previewUrl={previewUrl}
                        completedGeneration={completedGeneration}
                        recentGenerations={recentGenerations}
                        onDownload={handleDownload}
                        onDownloadGeneration={downloadGeneration}
                        onDeleteGeneration={deleteGeneration}
                    />
                </div>
            </div>
        </div>
    )
}
