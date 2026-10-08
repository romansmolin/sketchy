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
                <p>
                    <code>HttpOnly</code> means JavaScript running in the page cannot read them.{' '}
                    <code>SameSite=Lax</code> means they are not sent when another site makes a
                    background request to us. <code>Secure</code> means they are only ever sent
                    over HTTPS.
                </p>
                <p>
                    Neither cookie contains your name, your email address, or anything about what
                    you have generated. The session token is an opaque identifier that points at a
                    session record on our side.
                </p>
            </>
        ),
    },
    {
        id: 'what-we-do-not-set',
        title: 'What we do not set',
        body: (
            <>
                <p>
                    There is no analytics on this product. No Google Analytics, no product
                    analytics SDK, no advertising pixel, no session recording, no A/B testing
                    cookie, and no social media widget.
                </p>
                <p>
                    UseSketch also does not store anything in your browser&apos;s{' '}
                    <code>localStorage</code> or <code>sessionStorage</code>. The two cookies above
                    are the whole of what we keep on your device.
                </p>
                <p>
                    Because we set no tracking cookies, there is nothing here for you to opt out
                    of.
                </p>
                <p>
                    One thing to be aware of: when you buy credits, the payment page is loaded from
                    our payment gateway inside a frame on our site. Anything that page stores in
                    your browser is set by the gateway, for its own checkout and fraud checks. It
                    is not ours, we cannot read it, and it is not covered by this policy.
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
                <p>
                    A banner would in any case be pointless here. It would offer you a choice
                    between signing in and not signing in, which is the same choice you already
                    make by signing in.
                </p>
                <p>
                    The formal statement of the lawful basis relied on for these cookies is left to
                    legal review.
                </p>
                <p>[Pending legal review]</p>
            </>
        ),
    },
    {
        id: 'blocking-cookies',
        title: 'What happens if you block them',
        body: (
            <>
                <p>
                    You can browse the public pages of the site with cookies blocked. The marketing
                    pages, the pricing information and these policy pages all work.
                </p>
                <p>
                    You cannot sign in. Signing in is what sets{' '}
                    <code>better-auth.session_token</code>, and without it every request looks like
                    a new anonymous visitor. In practice you will appear to sign in successfully
                    and then immediately be treated as signed out. Since your credits, your
                    generations and your projects all belong to an account, none of the product is
                    usable in that state.
                </p>
                <p>
                    Blocking only third-party cookies is fine. Ours are first-party cookies, set by
                    this site.
                </p>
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
                    In every browser you can also clear cookies for this site alone by opening the
                    padlock or site-information icon in the address bar while on this site, and
                    using the cookies or site data option there.
                </p>
                <p>
                    Clearing the cookies for this site removes your session and signs you out. It
                    deletes nothing on our side: your credits, generations and projects are all
                    still there when you sign in again.
                </p>
                <p>
                    Signing out from within the app does the same thing more cleanly, and also ends
                    the session on our server rather than only in your browser.
                </p>
            </>
        ),
    },
    {
        id: 'changes',
        title: 'Changes to this policy',
        body: (
            <p>
                If we add a cookie, we will list it in the table above and change the effective
                date. If we ever add a cookie that is not strictly necessary, we will ask for your
                consent before setting it.
            </p>
        ),
    },
    {
        id: 'contact',
        title: 'Contact',
        body: (
            <>
                <p>
                    This service is operated by DIGIWEB SOLUTIONS LTD, registered in England and
                    Wales under company number 16726411, at Suite 6038, 128 Aldersgate Street,
                    Barbican, London, England, EC1A 4AE.
                </p>
                <p>
                    Questions about this policy? Email{' '}
                    <a href="mailto:info@usesketch.net">info@usesketch.net</a>. See also the{' '}
                    <a href="/privacy-policy">Privacy Policy</a>, which covers everything else we
                    hold about you.
                </p>
            </>
        ),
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
