import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/widgets/legal-page'

export const metadata: Metadata = {
    title: 'Terms of Service',
    description:
        'The terms that govern your use of UseSketch: accounts, credits and pricing, acceptable use, and what you can expect from an AI image editor.',
}

const sections: LegalSection[] = [
    {
        id: 'what-usesketch-is',
        title: 'What UseSketch is',
        body: (
            <>
                <p>
                    UseSketch turns a photo you upload into a styled image. There are two ways to
                    use it:
                </p>
                <ul>
                    <li>
                        <strong>Style transforms.</strong> You pick a style from our catalogue and
                        we apply it to your photo.
                    </li>
                    <li>
                        <strong>The chat editor.</strong> You open a project and describe the
                        change you want in your own words. Each message produces a new version, and
                        versions form a chain you can build on.
                    </li>
                </ul>
                <p>
                    Both are produced by an image model run by Google, not by us. That has real
                    consequences for what you can expect, so read{' '}
                    <a href="#ai-outputs">What the model produces</a> as well.
                </p>
                <p>
                    The service is operated by DIGIWEB SOLUTIONS LTD, company number 16726411,
                    registered at Suite 6038, 128 Aldersgate Street, Barbican, London, England,
                    EC1A 4AE.
                </p>
            </>
        ),
    },
    {
        id: 'your-account',
        title: 'Your account',
        body: (
            <>
                <p>
                    You sign in with an email address and a password. That is currently the only
                    sign-in method. You need an account to generate anything, because generating
                    costs credits and credits belong to an account.
                </p>
                <p>You agree to:</p>
                <ul>
                    <li>give a real email address you control,</li>
                    <li>keep your password to yourself and not share your account,</li>
                    <li>tell us if you think someone else has got into your account.</li>
                </ul>
                <p>
                    You are responsible for what happens under your account. A session lasts 7
                    days; changing your password signs out your other sessions.
                </p>
                <p>
                    You can delete your account yourself from your account settings. What that
                    removes is set out in the <a href="/privacy-policy">Privacy Policy</a>.
                </p>
            </>
        ),
    },
    {
        id: 'credits-and-pricing',
        title: 'Credits and pricing',
        body: (
            <>
                <p>
                    UseSketch is prepaid. You buy credits, then spend them on generations. There is
                    no subscription and no recurring charge.
                </p>
                <p>
                    <strong>One credit costs EUR 0.02.</strong> That rate is the same however many
                    you buy. There is no bulk discount, and the preset packs are simply common
                    amounts:
                </p>
                <ul>
                    <li>EUR 10.00 buys 500 credits</li>
                    <li>EUR 30.00 buys 1,500 credits</li>
                    <li>EUR 50.00 buys 2,500 credits</li>
                </ul>
                <p>
                    You can also enter a custom amount between EUR 10.00 and EUR 500.00. Custom
                    amounts are converted to whole credits and rounded down.
                </p>
                <p>What things cost:</p>
                <ul>
                    <li>a style transform costs 5 credits (EUR 0.10)</li>
                    <li>an edit in the chat editor costs 10 credits (EUR 0.20)</li>
                </ul>
                <p>
                    <strong>Credits do not expire.</strong> There is no expiry date on a credit and
                    no inactivity rule that takes them away. They remain on your account until you
                    spend them or delete the account.
                </p>
                <p>
                    Prices can change. A change applies to purchases made after it takes effect and
                    never retroactively to credits you already hold.
                </p>
            </>
        ),
    },
    {
        id: 'how-charging-works',
        title: 'How charging works',
        body: (
            <>
                <p>
                    <strong>You are charged only when a generation succeeds.</strong> The credits
                    come off your balance after the image has been produced and saved, not before.
                </p>
                <p>Which means:</p>
                <ul>
                    <li>
                        If the generation fails for any reason, you are charged nothing. The failed
                        attempt appears in your history with an error, and your balance is
                        untouched.
                    </li>
                    <li>
                        If you ask for an edit and the model replies with text instead of an image,
                        for example a clarifying question, that is not a generation and you are
                        charged nothing.
                    </li>
                    <li>
                        If your balance is below the cost of the generation, the request is
                        rejected before anything is sent to the model.
                    </li>
                </ul>
                <p>
                    Every spend is recorded as a transaction you can review, with the amount and
                    what it was for.
                </p>
                <p>
                    Refunds for purchases are covered by the{' '}
                    <a href="/return-policy">Return Policy</a>.
                </p>
            </>
        ),
    },
    {
        id: 'acceptable-use',
        title: 'Acceptable use',
        body: (
            <>
                <p>
                    This is an image editor that works on photographs of real things and real
                    people. The rules below are the ones that matter for that.
                </p>
                <p>
                    <strong>Only upload images you have the right to use.</strong> That means
                    photos you took, photos you own, or photos you have permission to use. Do not
                    upload stock photography, film or television stills, artwork, or anyone
                    else&apos;s copyrighted images without the right to do so.
                </p>
                <p>
                    <strong>Do not upload images of other people without their consent.</strong>{' '}
                    Someone appearing in the background of a street photo is one thing; taking a
                    photo of a specific person and running it through an image model is another.
                    Get their agreement first.
                </p>
                <p>You must not use UseSketch to attempt to produce:</p>
                <ul>
                    <li>
                        sexual content involving minors, or any sexualised image of a real child,
                        in any style. This is the one rule with no context in which it is
                        acceptable, and we will report it.
                    </li>
                    <li>
                        intimate or sexual images of a real person who has not consented to them,
                        including images made by altering an ordinary photo of them,
                    </li>
                    <li>
                        images designed to deceive people about a real person: putting someone
                        somewhere they were not, showing them doing something they did not do, or
                        presenting a generated image of them as a genuine photograph,
                    </li>
                    <li>
                        forged identity documents, certificates, receipts, or anything else meant
                        to pass as a real record,
                    </li>
                    <li>
                        content that harasses, threatens or demeans a person or group, or that
                        promotes violence.
                    </li>
                </ul>
                <p>You also must not:</p>
                <ul>
                    <li>
                        attempt to break, overload, scrape or reverse engineer the service, or work
                        around credit charging,
                    </li>
                    <li>
                        use another person&apos;s account, or resell access to yours,
                    </li>
                    <li>
                        use the service in a way that breaks the law where you are.
                    </li>
                </ul>
            </>
        ),
    },
    {
        id: 'your-content',
        title: 'Who owns what',
        body: (
            <>
                <p>
                    <strong>Your uploads stay yours.</strong> Uploading a photo does not give us
                    ownership of it. You give us only the permission we need to actually do what
                    you asked: to store the file, to send it and your instruction to the image
                    model, and to show the result back to you.
                </p>
                <p>
                    We do not use your photos or your prompts to train any model. We have no
                    training pipeline. What Google does with data sent to its API is governed by
                    Google&apos;s terms, which is why the{' '}
                    <a href="/privacy-policy#what-happens-to-your-photos">Privacy Policy</a> asks
                    you to think before uploading.
                </p>
                <p>
                    <strong>We claim no ownership of the images you generate.</strong> As far as we
                    are concerned they are yours to use, including commercially.
                </p>
                <p>
                    Two honest caveats. First, whether an AI-generated image attracts copyright at
                    all, and who would hold it, is unsettled and differs between countries, so we
                    cannot promise you own the output in the way you own a photo you took. Second,
                    if the image you uploaded was not yours to use, generating from it does not
                    make the result yours either.
                </p>
            </>
        ),
    },
    {
        id: 'ai-outputs',
        title: 'What the model produces',
        body: (
            <>
                <p>
                    Images are generated by a third-party model. We send your image and a prompt
                    and we get an image back. We do not control the model and we cannot guarantee
                    what it returns.
                </p>
                <p>Practically, this means:</p>
                <ul>
                    <li>
                        The same photo and the same style will not always produce the same result.
                    </li>
                    <li>
                        Results can be wrong, distorted, or simply not what you pictured. Faces,
                        hands and text in images are the usual places this shows.
                    </li>
                    <li>
                        The model may not follow your instruction exactly, or may ask you a
                        question instead of editing.
                    </li>
                    <li>
                        <strong>The model applies its own content filters.</strong> A request can
                        be refused for safety reasons even when you believe it is harmless, and we
                        cannot override that. A refusal is not a fault in the service, and it costs
                        you nothing.
                    </li>
                </ul>
                <p>
                    Generated images are not photographs. Do not present them as evidence of
                    anything, and do not rely on them where accuracy matters.
                </p>
            </>
        ),
    },
    {
        id: 'availability',
        title: 'Availability and changes to the service',
        body: (
            <>
                <p>
                    We may change, add or remove features, including styles in the catalogue. We
                    may take the service down for maintenance, and it can be unavailable because a
                    provider we depend on is unavailable.
                </p>
                <p>
                    If the service is down, you are not charged for generations you could not run,
                    because charging happens only on success. Credits you already hold are not
                    affected by downtime.
                </p>
            </>
        ),
    },
    {
        id: 'suspension-and-termination',
        title: 'Suspension and termination',
        body: (
            <>
                <p>
                    We may suspend or close your account if you break the acceptable use rules
                    above, if we are required to by law, or if your account is being used to attack
                    or defraud the service.
                </p>
                <p>
                    For anything other than the most serious breaches, we will tell you what the
                    problem is and give you a chance to respond. Uploading sexual content involving
                    minors is grounds for immediate closure and a report to the authorities.
                </p>
                <p>
                    You can stop using UseSketch at any time and delete your account from your
                    settings. How unused credits are treated when an account closes is set out in
                    the <a href="/return-policy">Return Policy</a>.
                </p>
            </>
        ),
    },
    {
        id: 'warranties-and-liability',
        title: 'Warranties, liability and indemnity',
        body: (
            <>
                <p>
                    The factual position is set out above: the service depends on a third-party
                    image model whose output we do not control, results vary, and requests can be
                    refused by a content filter. Nothing on this page should be read as a promise
                    that a particular image can be produced.
                </p>
                <p>
                    The formal warranty disclaimer, the limitation of liability, and the indemnity
                    are legal clauses that must be drafted and checked against UK consumer law
                    before they are relied on. They are deliberately not drafted here.
                </p>
                <p>[Pending legal review]</p>
            </>
        ),
    },
    {
        id: 'governing-law',
        title: 'Governing law and disputes',
        body: (
            <>
                <p>
                    UseSketch is operated by a company registered in England and Wales, and its
                    customers include consumers in the UK and the EU.
                </p>
                <p>
                    Which law governs these terms, which courts have jurisdiction, and how disputes
                    are resolved are questions with consumer-protection consequences. They are left
                    for legal review rather than asserted here.
                </p>
                <p>[Pending legal review]</p>
            </>
        ),
    },
    {
        id: 'changes-to-these-terms',
        title: 'Changes to these terms',
        body: (
            <p>
                We may update these terms. When we do, we will change the effective date at the top
                of this page. If a change materially affects what you are allowed to do or what you
                pay, we will make that clear rather than quietly reword the page. Continuing to use
                the service after a change means you accept the updated terms.
            </p>
        ),
    },
    {
        id: 'contact',
        title: 'Contact',
        body: (
            <p>
                For questions about these terms, email{' '}
                <a href="mailto:info@usesketch.net">info@usesketch.net</a>. Our registered address
                is Suite 6038, 128 Aldersgate Street, Barbican, London, England, EC1A 4AE.
            </p>
        ),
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
                        These terms govern your use of UseSketch. By creating an account or using
                        the service, you agree to them.
                    </p>
                    <p>
                        They are written to be read. If a section matters to you in practice,{' '}
                        <a href="#credits-and-pricing">Credits and pricing</a>,{' '}
                        <a href="#how-charging-works">How charging works</a> and{' '}
                        <a href="#acceptable-use">Acceptable use</a> are the ones to start with.
                    </p>
                </>
            }
            sections={sections}
        />
    )
}
