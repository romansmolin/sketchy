import { AppError } from '@/shared/errors/app-error'
import { getSession } from './get-session'

/**
 * Allows only users listed in ADMIN_EMAILS (comma-separated). Fails closed when unset.
 * Email must be verified: sign-up does not verify addresses, so anyone could otherwise
 * register a not-yet-taken admin email with a password and gain access.
 */
export async function requireAdmin() {
    const session = await getSession()
    if (!session?.user?.id) throw AppError.authenticationError()

    const adminEmails = (process.env.ADMIN_EMAILS ?? '')
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean)

    if (!session.user.emailVerified || !adminEmails.includes(session.user.email.toLowerCase())) {
        throw AppError.authorizationError()
    }

    return session.user
}
