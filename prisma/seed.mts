/**
 * Seed a fake test user with a large credit balance for local/QA work.
 *
 * Run: `npm run db:seed` (or `npx prisma db seed`).
 * Idempotent — re-running only resets the balance, it does not duplicate the user.
 *
 * Self-contained: it builds its own better-auth instance with the same Prisma
 * adapter the app uses, so it can run as a plain Node script without the app's
 * bundler-only import resolution. The scrypt password hash better-auth produces
 * is portable, so the created user logs in through the app normally.
 *
 * Reverse: `ctx.internalAdapter.deleteUser(userId)` cascades sessions,
 * accounts, credits and transactions.
 */

import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const TEST_USER = {
    email: 'test@example.com',
    password: 'test12345',
    name: 'Test User',
} as const

const CREDIT_BALANCE = 50_000
const SEED_TRANSACTION_REASON = 'seed:test-user'

const connectionString = process.env.DATABASE_URL || process.env.PRISMA_DATABASE_URL
if (!connectionString) {
    throw new Error('DATABASE_URL or PRISMA_DATABASE_URL must be set')
}

const pool = new Pool({ connectionString, max: 5 })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

const auth = betterAuth({
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    emailAndPassword: { enabled: true, requireEmailVerification: false },
    secret: process.env.BETTER_AUTH_SECRET || 'fallback-secret-for-development',
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
})

async function resolveTestUserId(): Promise<string> {
    const ctx = await auth.$context

    const existing = await ctx.internalAdapter.findUserByEmail(TEST_USER.email)
    if (existing) {
        console.log(`User already exists: ${TEST_USER.email} (${existing.user.id})`)
        return existing.user.id
    }

    const user = await ctx.internalAdapter.createUser({
        email: TEST_USER.email,
        name: TEST_USER.name,
        emailVerified: true,
    })

    const passwordHash = await ctx.password.hash(TEST_USER.password)
    await ctx.internalAdapter.linkAccount({
        userId: user.id,
        providerId: 'credential',
        accountId: user.id,
        password: passwordHash,
    })

    console.log(`Created user: ${TEST_USER.email} (${user.id})`)
    return user.id
}

async function setCreditBalance(userId: string): Promise<void> {
    const now = new Date()

    await prisma.user_credits.upsert({
        where: { userId },
        create: {
            id: crypto.randomUUID(),
            userId,
            balance: CREDIT_BALANCE,
            createdAt: now,
            updatedAt: now,
        },
        update: {
            balance: CREDIT_BALANCE,
            updatedAt: now,
        },
    })

    const existingGrant = await prisma.credit_transaction.findFirst({
        where: { userId, reason: SEED_TRANSACTION_REASON },
    })

    if (!existingGrant) {
        await prisma.credit_transaction.create({
            data: {
                id: crypto.randomUUID(),
                userId,
                type: 'grant',
                amount: CREDIT_BALANCE,
                status: 'SUCCESSFUL',
                reason: SEED_TRANSACTION_REASON,
                createdAt: now,
            },
        })
    }

    console.log(`Set balance to ${CREDIT_BALANCE} credits for ${userId}`)
}

async function main() {
    const userId = await resolveTestUserId()
    await setCreditBalance(userId)
    console.log('\nSeed complete.')
    console.log(`  email:    ${TEST_USER.email}`)
    console.log(`  password: ${TEST_USER.password}`)
    console.log(`  credits:  ${CREDIT_BALANCE}`)
}

main()
    .catch((error) => {
        console.error('Seed failed:', error)
        process.exitCode = 1
    })
    .finally(async () => {
        await prisma.$disconnect()
        await pool.end()
    })
