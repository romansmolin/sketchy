import { FooterBankingInfo } from '@/shared/components'
import { cn } from '@/shared/lib/css/utils'
import React from 'react'

interface MenuItem {
    title: string
    links: {
        text: string
        url: string
    }[]
}

interface FooterProps {
    logo?: {
        url: string
        src: string
        alt: string
        title: string
    }
    className?: string
    tagline?: string
    menuItems?: MenuItem[]
    copyright?: string
    bottomLinks?: {
        text: string
        url: string
    }[]
}

export const FooterVariant01 = ({
    // logo = {
    //     src: 'https://deifkwefumgah.cloudfront.net/shadcnblocks/block/block-1.svg',
    //     alt: 'blocks for shadcn/ui',
    //     title: 'Shadcnblocks.com',
    //     url: 'https://www.shadcnblocks.com',
    // },
    className,
    tagline = 'Sketches made easy.',
    menuItems = [
        {
            title: 'Product',
            links: [
                { text: 'Overview', url: '/' },
                { text: 'Generate Image', url: '/generate-image' },
                { text: 'Gallery', url: '/gallery' },
                { text: 'Wallet', url: '/wallet' },
            ],
        },
        {
            title: 'Account',
            links: [
                { text: 'Sign In', url: '/auth' },
                { text: 'Verify Email', url: '/verify-email' },
            ],
        },
        {
            title: 'Legal',
            links: [
                { text: 'Terms Of Service', url: '/terms-of-service' },
                { text: 'Privacy Policy', url: '/privacy-policy' },
                { text: 'Return Policy', url: '/return-policy' },
                { text: 'Cookie Policy', url: '/cookie-policy' },
            ],
        },
    ],
}: // copyright = '© 2025 Shadcnblocks.com. All rights reserved.',
// bottomLinks = [
//     { text: 'Terms of Service', url: '/terms-of-service' },
//     { text: 'Return Policy', url: '/return-policy' },
//     { text: 'Privacy Policy', url: '/privacy-policy' },
// ],
FooterProps) => {
    return (
        <section className={cn('py-32 w-full', className)}>
            <div className="container mx-auto">
                <footer>
                    <div className="grid grid-cols-2 gap-8 lg:grid-cols-6 px-4">
                        <div className="col-span-2 mb-8 lg:mb-0 mr-3 flex flex-col gap-5">
                            <p className="font-bold">{tagline}</p>
                            <FooterBankingInfo />
                        </div>
                        {menuItems.map((section, sectionIdx) => (
                            <div key={sectionIdx}>
                                <h3 className="mb-4 font-bold">{section.title}</h3>
                                <ul className="space-y-4 text-muted-foreground">
                                    {section.links.map((link, linkIdx) => (
                                        <li
                                            key={linkIdx}
                                            className="font-medium hover:text-primary"
                                        >
                                            <a href={link.url}>{link.text}</a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                        <div data-testid="footer-company-info">
                            <h3 className="mb-4 font-bold">Company</h3>
                            <ul className="space-y-2 text-muted-foreground">
                                <li>DIGIWEB SOLUTIONS LTD</li>
                                <li>Company number: 16726411</li>
                                <li>SUITE 6038</li>
                                <li>128 ALDERSGATE STREET</li>
                                <li>BARBICAN</li>
                                <li>LONDON</li>
                                <li>ENGLAND</li>
                                <li>EC1A 4AE</li>
                                <li>
                                    <a
                                        className="font-medium hover:text-primary"
                                        href="mailto:info@usesketch.net"
                                    >
                                        info@usesketch.net
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>
                    {/* <div className="mt-24 flex flex-col justify-between gap-4 border-t pt-8 text-sm font-medium text-muted-foreground md:flex-row md:items-center">
                        <p>{copyright}</p>
                        <ul className="flex gap-4">
                            {bottomLinks.map((link, linkIdx) => (
                                <li key={linkIdx} className="underline hover:text-primary">
                                    <a href={link.url}>{link.text}</a>
                                </li>
                            ))}
                        </ul>
                    </div> */}
                </footer>
            </div>
        </section>
    )
}
