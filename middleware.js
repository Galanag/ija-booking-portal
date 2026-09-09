// middleware.js
import { NextResponse } from 'next/server';

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Paths that should never be redirected
  const excludedPaths = [
    '/feedback',          // The feedback page itself
    '/api',               // All API routes (backend)
    '/_next',             // Next.js internal assets
    '/favicon.ico',
    '/images',
    '/css',
    '/js',
  ];

  const isExcluded = excludedPaths.some((path) =>
    pathname === path || pathname.startsWith(`${path}/`)
  );

  // ---- ENVIRONMENT TOGGLE ----
  // Read from environment variable (set in cPanel)
  const isMaintenanceMode = process.env.MAINTENANCE_MODE === 'true';

  // If maintenance mode is ON and the path is not excluded, redirect to /feedback
  if (isMaintenanceMode && !isExcluded) {
    const url = request.nextUrl.clone();
    url.pathname = '/feedback';
    return NextResponse.redirect(url);
  }

  // Otherwise, continue as normal
  return NextResponse.next();
}

// Optional: only run on certain paths (improves performance)
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimisation)
     * - favicon.ico
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};