import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Middleware for route protection and session validation
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Get session cookie
  const sessionToken = request.cookies.get('better-auth.session_token');

  // Protected routes that require authentication
  const isProtectedRoute = pathname.startsWith('/dashboard') || pathname.startsWith('/app');

  // Auth routes that should redirect to dashboard if already authenticated
  const isAuthRoute = pathname.startsWith('/auth');

  // If accessing protected route without session, redirect to auth
  if (isProtectedRoute && !sessionToken) {
    const url = new URL('/auth', request.url);
    return NextResponse.redirect(url);
  }

  // If accessing auth route with session, redirect to dashboard
  if (isAuthRoute && sessionToken) {
    const url = new URL('/dashboard', request.url);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

/**
 * Matcher configuration
 * Only run middleware on specific paths
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     * - api routes
     */
    '/((?!_next/static|_next/image|favicon.ico|public|api).*)',
  ],
};
