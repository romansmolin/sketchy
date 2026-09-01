import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/widgets/legal-page'

export const metadata: Metadata = {
    title: 'Terms of Service',
    description: 'Read the UseSketch terms of service governing use of our photo-to-sketch platform.',
}

const sections: LegalSection[] = [
    {
        id: 'acceptable-use',
        title: 'Acceptable use',
        body: (
            <ul>
                <li>Use the service only for lawful purposes.</li>
                <li>Do not attempt to reverse engineer or disrupt the service.</li>
                <li>Respect intellectual property and privacy rights.</li>
            </ul>
        ),
    },
    {
        id: 'payments-and-refunds',
        title: 'Payments and refunds',
        body: (
            <p>
                If you purchase paid features, you agree to our pricing and billing terms. Refund
                eligibility is described in our Return Policy.
            </p>
        ),
    },
    {
        id: 'termination',
        title: 'Termination',
        body: (
            <p>
                We may suspend or terminate access if we reasonably believe you have violated these
                terms or if required by law.
            </p>
        ),
    },
    {
        id: 'contact',
        title: 'Contact',
        body: <p>For questions about these terms, contact support.</p>,
    },
]

export default function TermsOfServicePage() {
    return (
        <LegalPage
            title="Terms of Service"
            lastUpdated="Effective date: January 26, 2026"
            intro={
                <>
                    <p>
                        These Terms of Service govern your access to and use of our application,
                        website, and related services. By using the service, you agree to these
                        terms.
                    </p>
                    <p>
                        You are responsible for all activity that occurs under your account. You
                        must provide accurate information and keep your credentials secure.
                    </p>
                </>
            }
            sections={sections}
        />
    )
}
