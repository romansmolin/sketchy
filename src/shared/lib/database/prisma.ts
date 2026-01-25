import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined
    prismaPool: Pool | undefined
}

/**
 * Prisma singleton with pg adapter
 * Uses DATABASE_URL (direct connection) for Better Auth compatibility
 * Accelerate (PRISMA_DATABASE_URL) can cause timeouts with Better Auth
 */
export const prisma =
    globalForPrisma.prisma ??
    (() => {
        // Use direct DATABASE_URL instead of PRISMA_DATABASE_URL (Accelerate)
        // Better Auth works best with direct connections
        const connectionString = process.env.DATABASE_URL || process.env.PRISMA_DATABASE_URL

        if (!connectionString) {
            throw new Error('DATABASE_URL or PRISMA_DATABASE_URL must be set')
        }

        const pool =
            globalForPrisma.prismaPool ??
            new Pool({
                connectionString,
                // Add connection pool settings to prevent timeouts
                max: 10, // Maximum number of clients in the pool
                idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
                connectionTimeoutMillis: 10000, // Return error after 10 seconds if connection not established
            })

        const adapter = new PrismaPg(pool)

        if (process.env.NODE_ENV !== 'production') {
            globalForPrisma.prismaPool = pool
        }

        return new PrismaClient({
            adapter,
            log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
        })
    })()

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma
}
