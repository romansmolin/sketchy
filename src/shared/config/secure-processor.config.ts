import 'server-only'

const readRequired = (name: string): string => {
    const value = process.env[name]
    if (!value || value.trim().length === 0) {
        throw new Error(`Missing required env var: ${name}`)
    }
    return value
}

const formatPublicKey = (raw: string): string => {
    const normalized = raw
        .replace(/-----BEGIN PUBLIC KEY-----/g, '')
        .replace(/-----END PUBLIC KEY-----/g, '')
        .replace(/\r?\n/g, '')
        .replace(/\\n/g, '')
        .trim()

    const wrapped = normalized.match(/.{1,64}/g)?.join('\n') ?? normalized
    return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`
}

const resolveBackendUrl = (): string => {
    const raw = readRequired('BACKEND_URL').replace(/\/$/, '')
    if (process.env.NODE_ENV === 'production' && raw.startsWith('http://')) {
        throw new Error('BACKEND_URL must use HTTPS in production for payment callbacks')
    }
    return raw
}

const resolveFrontendUrl = (): string => {
    const raw = (process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || '')
        .split(',')[0]
        ?.trim()
    if (!raw) {
        throw new Error('Missing required env var: FRONTEND_URL (or NEXT_PUBLIC_APP_URL)')
    }
    return raw.replace(/\/$/, '')
}

type SecureProcessorConfig = {
    readonly shopId: string
    readonly secretKey: string
    readonly publicKey: string
    readonly apiBaseUrl: string
    readonly checkoutTokenPath: string
    readonly backendBaseUrl: string
    readonly frontendBaseUrl: string
    readonly authHeader: string
    readonly isTestMode: boolean
}

const buildConfig = (): SecureProcessorConfig => {
    const shopId = readRequired('SECURE_PROCESSOR_SHOP_ID')
    const secretKey = readRequired('SECURE_PROCESSOR_SECRET_KEY')

    return {
        shopId,
        secretKey,
        publicKey: formatPublicKey(readRequired('SECURE_PROCESSOR_PUBLIC_KEY')),
        apiBaseUrl: readRequired('SECURE_PROCESSOR_API_BASE_URL').replace(/\/$/, ''),
        checkoutTokenPath: readRequired('SECURE_PROCESSOR_CHECKOUT_TOKEN_PATH'),
        backendBaseUrl: resolveBackendUrl(),
        frontendBaseUrl: resolveFrontendUrl(),
        authHeader: `Basic ${Buffer.from(`${shopId}:${secretKey}`).toString('base64')}`,
        isTestMode: process.env.SECURE_PROCESSOR_TEST_MODE === 'true',
    }
}

let cached: SecureProcessorConfig | null = null

/**
 * Resolves the Secure Processor config, reading and validating env vars on first
 * access and memoizing the result.
 *
 * Validation is deferred to first access (not module load) so that a missing
 * payment env var only breaks code paths that actually touch payments, rather
 * than every API route that transitively imports the DI container.
 */
export const getSecureProcessorConfig = (): SecureProcessorConfig => {
    if (!cached) {
        cached = buildConfig()
    }
    return cached
}

/**
 * Backwards-compatible accessor. Field reads are lazy: `secureProcessorConfig.foo`
 * triggers env validation only when `foo` is actually read.
 */
export const secureProcessorConfig = new Proxy({} as SecureProcessorConfig, {
    get: (_target, prop: string | symbol) =>
        getSecureProcessorConfig()[prop as keyof SecureProcessorConfig],
})
