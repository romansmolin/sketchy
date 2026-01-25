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
