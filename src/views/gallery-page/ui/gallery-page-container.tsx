'use client'

import { GalleryPage } from './gallery-page'
import { useGallery } from '@/features/image-transform'

const GALLERY_LIMIT = 24

export const GalleryPageContainer = () => {
    const { items, isLoading, remove } = useGallery({ limit: GALLERY_LIMIT })

    return (
        <GalleryPage
            items={items}
            isLoading={isLoading}
            totalCount={items.length}
            onDelete={remove}
        />
    )
}
