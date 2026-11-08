import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorCode } from '@/shared/errors/error-codes'
import { getSession } from './get-session'
import { requireAdmin } from './require-admin'

vi.mock('./get-session', () => ({ getSession: vi.fn() }))

const signInAs = (email: string, emailVerified = true) =>
    vi.mocked(getSession).mockResolvedValue({ user: { id: 'u1', email, emailVerified } } as never)

describe('requireAdmin', () => {
    beforeEach(() => {
        vi.stubEnv('ADMIN_EMAILS', 'owner@example.com, Second@example.com')
    })

    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('allows a verified listed email, case-insensitively', async () => {
        signInAs('second@EXAMPLE.com')
        await expect(requireAdmin()).resolves.toMatchObject({ id: 'u1' })
    })

    it('rejects a missing session with AUTH_REQUIRED', async () => {
        vi.mocked(getSession).mockResolvedValue(null)
        await expect(requireAdmin()).rejects.toMatchObject({ code: ErrorCode.AUTH_REQUIRED })
    })

    it('rejects an unlisted email', async () => {
        signInAs('user@example.com')
        await expect(requireAdmin()).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN })
    })

    it('rejects a listed but unverified email', async () => {
        signInAs('owner@example.com', false)
        await expect(requireAdmin()).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN })
    })

    it('rejects everyone when ADMIN_EMAILS is unset', async () => {
        vi.stubEnv('ADMIN_EMAILS', '')
        signInAs('owner@example.com')
        await expect(requireAdmin()).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN })
    })
})
