import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/widgets/legal-page'

export const metadata: Metadata = {
    title: 'Privacy Policy',
    description: 'Learn how UseSketch collects, uses, and protects your personal data and uploaded photos.',
}

const sections: LegalSection[] = [
    {
        id: 'information-we-collect',
        title: 'Information we collect',
        body: (
            <ul>
                <li>Account information such as name and email address.</li>
                <li>Usage data including pages visited and actions taken.</li>
                <li>Payment details processed by our payment provider.</li>
            </ul>
        ),
    },
    {
        id: 'how-we-use-data',
        title: 'How we use data',
        body: (
            <ul>
                <li>Provide and improve the service.</li>
                <li>Communicate important updates and support messages.</li>
                <li>Maintain security and prevent abuse.</li>
            </ul>
        ),
    },
    {
        id: 'your-choices',
        title: 'Your choices',
        body: (
            <p>
                You can update your account information or request deletion by contacting support.
                We retain data only as necessary to provide the service and meet legal obligations.
            </p>
        ),
    },
    {
        id: 'contact',
        title: 'Contact',
        body: <p>If you have questions about this policy, contact support.</p>,
    },
]

export default function PrivacyPolicyPage() {
    return (
        <LegalPage
            title="Privacy Policy"
            lastUpdated="Effective date: January 26, 2026"
            intro={
                <p>
                    This Privacy Policy explains how we collect, use, and protect your information
                    when you use our services.
                </p>
            }
            sections={sections}
        />
    )
}
