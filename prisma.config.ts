import 'dotenv/config'
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
    schema: 'prisma/schema.prisma',
    migrations: {
        path: 'prisma/migrations',
        seed: 'node --env-file=.env prisma/seed.mts',
    },
    datasource: {
        // Use DATABASE_URL for migrations (direct connection)
        // PRISMA_DATABASE_URL is for Accelerate (used in runtime)
        url: env('DATABASE_URL'),
    },
})
