import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl

    // Get session cookie (production uses __Secure- prefix)
    const sessionToken =
        request.cookies.get('__Secure-better-auth.session_token') ||
        request.cookies.get('better-auth.session_token')

    // Protected routes that require authentication
    const isProtectedRoute =
        pathname.startsWith('/dashboard') ||
        pathname.startsWith('/app') ||
        pathname.startsWith('/generate-image')

    // Auth routes that should redirect to dashboard if already authenticated
    const isAuthRoute = pathname.startsWith('/auth')

    // If accessing protected route without session, redirect to auth
    if (isProtectedRoute && !sessionToken) {
        const url = new URL('/auth', request.url)
        return NextResponse.redirect(url)
    }

    // If accessing auth route with session, redirect to dashboard
    if (isAuthRoute && sessionToken) {
        const url = new URL('/generate-image', request.url)
        return NextResponse.redirect(url)
    }

    return NextResponse.next()
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico|public|api).*)'],
}
