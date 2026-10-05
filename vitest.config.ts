import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Unit tests for pure domain logic and server use cases (UI flows are covered by Playwright).
export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src'),
            // `server-only` throws outside a React Server environment; it is a no-op in Node tests.
            'server-only': path.resolve(__dirname, 'tests/unit/server-only-stub.ts'),
        },
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
        setupFiles: ['tests/unit/setup.ts'],
    },
})
