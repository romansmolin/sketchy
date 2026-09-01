import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/widgets/legal-page'

export const metadata: Metadata = {
    title: 'Cookie Policy',
    description: 'Learn which cookies UseSketch sets and why. Only strictly necessary sign-in cookies are used.',
}

const sections: LegalSection[] = [
    {
        id: 'cookies-we-use',
        title: 'Cookies we use',
        body: (
            <>
                <p>
                    UseSketch sets exactly two cookies. Both are strictly necessary to sign in and
                    keep you signed in. The product sets no analytics, advertising, or third-party
                    tracking cookies.
                </p>
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-border">
                                <th className="py-3 pr-4 font-semibold text-foreground">
                                    Cookie name
                                </th>
                                <th className="py-3 pr-4 font-semibold text-foreground">Purpose</th>
                                <th className="py-3 font-semibold text-foreground">Lifetime</th>
                            </tr>
                        </thead>
                        <tbody className="text-foreground">
                            <tr className="border-b border-border/60 align-top">
                                <td className="py-3 pr-4 font-mono text-xs">
                                    better-auth.session_token
                                </td>
                                <td className="py-3 pr-4">
                                    Keeps you signed in between requests.
                                </td>
                                <td className="py-3">7 days</td>
                            </tr>
                            <tr className="border-b border-border/60 align-top">
                                <td className="py-3 pr-4 font-mono text-xs">
                                    better-auth.session_data
                                </td>
                                <td className="py-3 pr-4">
                                    A short-lived cache of your session so that not every request
                                    has to query the database.
                                </td>
                                <td className="py-3">5 minutes</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p>
                    Both cookies are <code>HttpOnly</code> and use <code>SameSite=Lax</code>. In
                    production, <code>better-auth.session_token</code> is also marked{' '}
                    <code>Secure</code> and its name is prefixed with <code>__Secure-</code>.
                </p>
            </>
        ),
    },
    {
        id: 'consent',
        title: 'Why there is no cookie banner',
        body: (
            <>
                <p>
                    Because UseSketch uses only strictly necessary cookies, no cookie consent
                    banner is required.
                </p>
                <p>[Pending legal review]</p>
            </>
        ),
    },
    {
        id: 'clearing-cookies',
        title: 'How to clear cookies',
        body: (
            <>
                <p>
                    You can view and delete cookies through your browser settings. The exact steps
                    vary by browser:
                </p>
                <ul>
                    <li>Chrome: Settings, then Privacy and security, then Cookies and other site data.</li>
                    <li>Firefox: Settings, then Privacy &amp; Security, then Cookies and Site Data.</li>
                    <li>Safari: Settings, then Privacy, then Manage Website Data.</li>
                    <li>Edge: Settings, then Cookies and site permissions, then Manage and delete cookies and site data.</li>
                </ul>
                <p>
                    Clearing the cookies for this site removes your session and signs you out. You
                    can sign in again at any time.
                </p>
            </>
        ),
    },
    {
        id: 'contact',
        title: 'Contact',
        body: <p>Questions about this policy? Contact support.</p>,
    },
]

export default function CookiePolicyPage() {
    return (
        <LegalPage
            title="Cookie Policy"
            lastUpdated="Effective date: September 1, 2026"
            intro={
                <p>
                    This Cookie Policy explains which cookies UseSketch sets when you use the
                    service and why.
                </p>
            }
            sections={sections}
        />
    )
}
