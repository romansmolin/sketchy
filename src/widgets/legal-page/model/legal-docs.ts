export type LegalDocument = {
    title: string
    href: string
}

/**
 * Canonical list of legal documents in the marketing surface.
 * Used to build the cross-linking footer strip on every legal page.
 */
export const LEGAL_DOCUMENTS: LegalDocument[] = [
    { title: 'Terms of Service', href: '/terms-of-service' },
    { title: 'Privacy Policy', href: '/privacy-policy' },
    { title: 'Return Policy', href: '/return-policy' },
    { title: 'Cookie Policy', href: '/cookie-policy' },
]
