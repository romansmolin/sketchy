import { cookies } from 'next/headers';
import { auth } from './auth.config';

/**
 * Get the current session from the request
 * Server-side only helper for route handlers and server components
 */
export async function getSession() {
  const cookieStore = await cookies();
  const sessionToken =
    cookieStore.get('__Secure-better-auth.session_token')?.value ||
    cookieStore.get('better-auth.session_token')?.value;

  if (!sessionToken) {
    return null;
  }

  const cookieName = cookieStore.get('__Secure-better-auth.session_token')
    ? '__Secure-better-auth.session_token'
    : 'better-auth.session_token';

  try {
    const session = await auth.api.getSession({
      headers: {
        cookie: `${cookieName}=${sessionToken}`,
      },
    });

    return session;
  } catch (error) {
    console.error('[Auth] Failed to get session:', error);
    return null;
  }
}
