import { FeatureSectionVariant01 } from './variants/variant-01'
import { FeatureSectionVariant02 } from './variants/variant-02'

export const FeatureSection = ({ variant = 'variant-01' }) => {
    switch (variant) {
        case 'variant-01':
            return <FeatureSectionVariant01 />
        case 'variant-02':
            return <FeatureSectionVariant02 />
        default:
            return <FeatureSectionVariant01 />
    }
}
