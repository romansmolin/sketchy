import { HeroSectionProps } from '../model/types'
import { HeroVariant01 } from './variants/variant-01'
import { HeroVariant02 } from './variants/variant-02'

export const HeroSection = ({ variant = 'variant-02' }: HeroSectionProps) => {
    switch (variant) {
        case 'variant-01':
            return <HeroVariant01 />
        case 'variant-02':
            return <HeroVariant02 />
        default:
            return <HeroVariant02 />
    }
}
