import { redirect } from 'next/navigation'
import { getSession } from '@/shared/lib/auth/get-session'

import SidebarLayout from '@/widgets/sidebar/ui/sidebar'

import type { Metadata } from 'next'
import { Anton, Geist, Geist_Mono } from 'next/font/google'
import '../globals.css'
import { Providers } from '../providers'

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin'],
})

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
})

// Canvas `display` font (thumbnails, memes). Only the CSS variable is exposed; the canvas renderer
// resolves it (see features/canvas-editor/model/resolve-canvas-font.ts).
const displayFont = Anton({
    variable: '--font-display',
    weight: '400',
    subsets: ['latin'],
})

export const metadata: Metadata = {
    title: {
        default: 'Dashboard · UseSketch',
        template: '%s · UseSketch',
    },
    description: 'Create and manage your AI-generated sketches.',
    robots: { index: false, follow: false },
}

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    const session = await getSession()

    if (!session) redirect('/auth')

    return (
        <html lang="en">
            <body className={`${geistSans.variable} ${geistMono.variable} ${displayFont.variable} antialiased`}>
                <Providers>
                    <SidebarLayout>
                        {/* SidebarInset is already a flex column <main>. Page groups pick their own
                            wrapper: (contained) centers content, the editor goes full-bleed. */}
                        {children}
                    </SidebarLayout>
                </Providers>
            </body>
        </html>
    )
}
