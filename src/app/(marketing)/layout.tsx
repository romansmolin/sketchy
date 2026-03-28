import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import '../globals.css'
import { Providers } from '../providers'
import { Header } from '@/widgets/header'
import { Footer } from '@/widgets/footer'

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin'],
})

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
})

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://usesketch.com'

export const metadata: Metadata = {
    title: {
        default: 'UseSketch — Turn Photos into Sketches in Seconds',
        template: '%s · UseSketch',
    },
    description:
        'Transform your photos into stunning pencil drawings and comic-style sketches with AI. Upload a photo, pick a style, and download your sketch in seconds.',
    applicationName: 'UseSketch',
    metadataBase: new URL(siteUrl),
    keywords: [
        'photo to sketch',
        'AI sketch generator',
        'pencil drawing from photo',
        'comic style photo',
        'sketch converter',
        'photo to drawing',
    ],
    authors: [{ name: 'UseSketch' }],
    creator: 'UseSketch',
    openGraph: {
        type: 'website',
        locale: 'en_US',
        siteName: 'UseSketch',
        title: 'UseSketch — Turn Photos into Sketches in Seconds',
        description:
            'Transform your photos into stunning pencil drawings and comic-style sketches with AI. Upload, pick a style, download.',
        url: siteUrl,
    },
    twitter: {
        card: 'summary_large_image',
        title: 'UseSketch — Turn Photos into Sketches in Seconds',
        description:
            'Transform your photos into stunning pencil drawings and comic-style sketches with AI.',
        creator: '@usesketch',
    },
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
        },
    },
}

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html lang="en">
            <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
                <Providers>
                    <Header />
                    {children}
                    <Footer />
                </Providers>
            </body>
        </html>
    )
}
