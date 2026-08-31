import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { prisma } from '../database/prisma'

export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: 'postgresql',
    }),
    emailAndPassword: {
        enabled: true,
        // Disable email verification until email service is configured
        requireEmailVerification: false,
        // If you want to enable email verification, configure emailVerification below
    },
    user: {
        // Allow account self-deletion. Password-based users confirm with their
        // password; no email verification flow is wired up yet.
        deleteUser: {
            enabled: true,
        },
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID || '',
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
            enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        },
    },
    session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        updateAge: 60 * 60 * 24, // 1 day
        cookieCache: {
            enabled: true,
            maxAge: 60 * 5, // 5 minutes
        },
    },
    advanced: {
        cookiePrefix: 'better-auth',
        crossSubDomainCookies: {
            enabled: process.env.NODE_ENV === 'production',
        },
        defaultCookieAttributes: {
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
        },
    },
    secret: process.env.BETTER_AUTH_SECRET || 'fallback-secret-for-development',
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
    // Add email verification config when ready:
    // emailVerification: {
    //     sendVerificationEmail: async ({ user, url }) => {
    //         // Send email using your email service (Resend, SendGrid, etc.)
    //         console.log('Verification email:', { user: user.email, url })
    //     },
    // },
})

export type Session = typeof auth.$Infer.Session
