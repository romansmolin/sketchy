import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/widgets/legal-page'

export const metadata: Metadata = {
    title: 'Return Policy',
    description: 'Understand the UseSketch refund and return policy for credit purchases.',
}

const sections: LegalSection[] = [
    {
        id: 'eligible-refunds',
        title: 'Eligible refunds',
        body: (
            <ul>
                <li>Duplicate or accidental charges.</li>
                <li>Billing errors confirmed by our support team.</li>
                <li>Service unavailability that materially impacted your use.</li>
            </ul>
        ),
    },
    {
        id: 'non-refundable-items',
        title: 'Non-refundable items',
        body: (
            <ul>
                <li>Usage-based charges already incurred.</li>
                <li>Accounts terminated for policy violations.</li>
            </ul>
        ),
    },
    {
        id: 'how-to-request',
        title: 'How to request',
        body: (
            <p>
                Contact support with your order details and a brief description of the issue. We
                will respond within a reasonable time frame.
            </p>
        ),
    },
]

export default function ReturnPolicyPage() {
    return (
        <LegalPage
            title="Return Policy"
            lastUpdated="Effective date: January 26, 2026"
            intro={
                <>
                    <p>
                        If you are not satisfied with a purchase, you may request a refund in
                        accordance with the policy below.
                    </p>
                    <p>
                        Requests must be submitted within 14 days of the original purchase date.
                        Refunds are processed to the original payment method.
                    </p>
                </>
            }
            sections={sections}
        />
    )
}
