import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isStaffRole } from '@/lib/roles';

const SESSION_COOKIE =
  process.env.NODE_ENV === 'production'
    ? '__Secure-next-auth.session-token'
    : 'next-auth.session-token';

const ALLOWED_COUNTRY = 'AM';

const GEO_BLOCKED_HTML = `<!DOCTYPE html>
<html lang="hy">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>503 — Ծառայությունը հասանելի չէ</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0f172a; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 24px; text-align: center; }
    .box { max-width: 420px; }
    .code { font-size: 64px; font-weight: 800; line-height: 1; color: #ef4444; margin: 0 0 12px; }
    h1 { font-size: 22px; margin: 0 0 8px; }
    p { font-size: 15px; color: #94a3b8; margin: 0; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="box">
    <div class="code">503</div>
    <h1>Ծառայությունը հասանելի չէ</h1>
    <p>Կայքը հասանելի է միայն Հայաստանի Հանրապետության տարածքում։</p>
  </div>
</body>
</html>`;

async function readAuthToken(request: NextRequest) {
  const named = request.cookies.get(SESSION_COOKIE);
  const legacy = request.cookies.get('next-auth.session-token');
  const secure = request.cookies.get('__Secure-next-auth.session-token');
  const sessionCookie = named || secure || legacy;

  if (!sessionCookie?.value) {
    return null;
  }

  return getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: sessionCookie.name,
  });
}

function isProtectedRoute(pathname: string): boolean {
  return (
    pathname === '/account' ||
    pathname === '/account-menu' ||
    pathname.startsWith('/account/') ||
    pathname.startsWith('/im/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  );
}

export default async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Geo-block: allow only Armenia (AM) via Nginx X-Country-Code header
  const isPaymentCallback =
    pathname.startsWith('/api/telcell/') ||
    pathname.startsWith('/api/payments/');
  const country = (
    request.headers.get('x-country-code') ||
    request.headers.get('cf-ipcountry')
  )?.toUpperCase();

  if (!isPaymentCallback && country && country !== ALLOWED_COUNTRY) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Service unavailable in your region' },
        { status: 503 }
      );
    }
    return new NextResponse(GEO_BLOCKED_HTML, {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  // Public routes pass through
  if (!isProtectedRoute(pathname)) {
    return NextResponse.next();
  }

  // Allow /account page (login + profile live here)
  if (pathname === '/account') {
    return NextResponse.next();
  }

  // Admin routes — staff only
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    try {
      const token = await readAuthToken(request);

      if (token && isStaffRole((token as { role?: string }).role)) {
        return NextResponse.next();
      }

      const signInUrl = new URL('/account', request.url);
      signInUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(signInUrl);
    } catch {
      const signInUrl = new URL('/account', request.url);
      signInUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(signInUrl);
    }
  }

  const token = await readAuthToken(request);

  if (!token) {
    const signInUrl = new URL('/account', request.url);
    signInUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)',
  ],
};
