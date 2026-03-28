import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://usesketch.com'

    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: ['/api/', '/generate-image', '/gallery', '/wallet', '/auth', '/verify-email'],
            },
        ],
        sitemap: `${siteUrl}/sitemap.xml`,
    }
}
