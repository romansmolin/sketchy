'use client'

import { CollageControls, useCollage } from '@/features/collage'

export const CollagePage = () => {
    const collage = useCollage()

    return (
        <div className="min-h-screen bg-background">
            <div className="container mx-auto max-w-2xl px-4 py-8">
                <h1 className="mb-2 text-4xl font-bold">Collage</h1>
                <p className="mb-8 text-muted-foreground">
                    Upload a few photos and describe how to merge them into one image.
                </p>

                <CollageControls {...collage} />
            </div>
        </div>
    )
}
