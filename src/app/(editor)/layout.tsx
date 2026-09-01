import { redirect } from 'next/navigation'
import { getSession } from '@/shared/lib/auth/get-session'

import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import '../globals.css'
import { Providers } from '../providers'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata: Metadata = {
    title: { default: 'Editor · UseSketch', template: '%s · UseSketch' },
    description: 'Edit photos by simply asking.',
    robots: { index: false, follow: false },
}

export default async function EditorLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    const session = await getSession()
    if (!session) redirect('/auth')

    return (
        <html lang="en" className="dark">
            <body
                className={`${geistSans.variable} ${geistMono.variable} antialiased bg-neutral-950 text-neutral-100`}
            >
                <Providers>{children}</Providers>
            </body>
        </html>
    )
}
