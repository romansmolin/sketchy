import { HowItWorksSectionProps } from '../model/types'
import { HowItWorksVariant01 } from './variants/variant-01'

export function HowItWorksSection({ variant = 'variant-01', ...props }: HowItWorksSectionProps) {
    switch (variant) {
        case 'variant-01':
        default:
            return <HowItWorksVariant01 {...props} />
    }
}
