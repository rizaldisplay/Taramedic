import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { PUBLIC_DISPLAY_ROUTES } from '@/lib/public-routes';

// Route yang boleh diakses tanpa login (halaman auth + layar publik/kiosk).
const AUTH_ROUTES = ['/login', '/verify-otp'];
const PUBLIC_ROUTES = ['/', ...PUBLIC_DISPLAY_ROUTES];

const matches = (pathname: string, routes: string[]) =>
  routes.some((route) =>
    route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`),
  );

export function proxy(request: NextRequest) {
  const token = request.cookies.get('access_token')?.value;
  const { pathname } = request.nextUrl;

  // Sudah login tapi membuka halaman auth -> ke dashboard
  if (matches(pathname, AUTH_ROUTES)) {
    return token ? NextResponse.redirect(new URL('/dashboard', request.url)) : NextResponse.next();
  }

  if (matches(pathname, PUBLIC_ROUTES)) {
    return NextResponse.next();
  }

  // Semua route lain (dashboard) wajib login
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

/**
 * Lewati API routes, internal _next, dan semua file statis (apa pun yang
 * berekstensi, mis. .png, .mp3, .onnx, .wasm untuk TTS di /public).
 */
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'],
};
