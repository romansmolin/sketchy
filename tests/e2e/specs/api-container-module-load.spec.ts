import { expect, test } from '@playwright/test'

/**
 * Regression guard: routes that import the server DI container must not 500 at
 * module-load time when payment env vars are absent.
 *
 * `secure-processor.config.ts` is transitively imported by `container.server.ts`,
 * which every API route imports. It used to validate env vars at module scope, so
 * a missing `SECURE_PROCESSOR_PUBLIC_KEY` turned every route into a 500 before the
 * request handler (and its auth check) ever ran. Config resolution is now lazy, so
 * an unauthenticated request should reach the handler and return 401, not 500.
 */
test.describe('API routes importing the DI container', () => {
    const containerBackedRoutes = [
        '/api/generations?limit=10',
        '/api/generations/gallery?limit=5',
        '/api/credits/balance',
        '/api/credits/wallet',
    ]

    for (const route of containerBackedRoutes) {
        test(`GET ${route} returns 401 when unauthenticated, not 500`, async ({ request }) => {
            const response = await request.get(route)
            expect(response.status()).toBe(401)
        })
    }
})
