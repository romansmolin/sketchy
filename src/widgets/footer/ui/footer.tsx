import React from 'react'
import { FooterVariant01 } from './variants/variant-01'

export const Footer = ({ variant = 'variant-01' }) => {
    switch (variant) {
        case 'variant-01':
            return <FooterVariant01 />
        default:
            return <FooterVariant01 />
    }
}
