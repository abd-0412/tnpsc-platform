import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const MW_CACHE_COOKIE = 'tnpsc_mw_ctx';
const MW_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyCachedCtx(
  cookieVal: string | undefined,
  secret: string
): Promise<{ uid: string; role: string; active: boolean } | null> {
  if (!cookieVal) return null;
  const parts = cookieVal.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigHex] = parts;
  try {
    const expected = await signPayload(payloadB64, secret);
    if (sigHex !== expected) return null;
    const json = JSON.parse(atob(payloadB64));
    if (!json || typeof json.exp !== 'number' || Date.now() > json.exp) return null;
    return { uid: json.uid, role: json.role, active: Boolean(json.active) };
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Public asset or auth/api endpoint
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/auth') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const secret = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'tnpsc-mw-fallback-secret';
  const hasSbAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));

  // Fast path: if user is on /learner or /admin and has a valid short-lived signed role cookie + sb auth cookie,
  // skip the ~600ms Supabase Auth + profiles DB round-trip completely!
  if (hasSbAuthCookie && pathname !== '/login' && pathname !== '/inactive') {
    const cached = await verifyCachedCtx(request.cookies.get(MW_CACHE_COOKIE)?.value, secret);
    if (cached) {
      if (!cached.active) {
        const url = request.nextUrl.clone();
        url.pathname = '/inactive';
        return NextResponse.redirect(url);
      }
      if (pathname.startsWith('/admin') && cached.role !== 'admin') {
        const url = request.nextUrl.clone();
        url.pathname = '/learner';
        return NextResponse.redirect(url);
      }
      if (pathname.startsWith('/learner') && cached.role === 'admin') {
        const url = request.nextUrl.clone();
        url.pathname = '/admin';
        return NextResponse.redirect(url);
      }
      if (pathname === '/') {
        const url = request.nextUrl.clone();
        url.pathname = cached.role === 'admin' ? '/admin' : '/learner';
        return NextResponse.redirect(url);
      }
      return NextResponse.next();
    }
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key',
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh auth session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Helper to ensure refreshed auth cookies are preserved across redirects
  const createRedirect = (targetUrl: URL) => {
    const redirectRes = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectRes.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectRes;
  };

  // Not logged in
  if (!user) {
    if (pathname.startsWith('/admin') || pathname.startsWith('/learner')) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirectTo', pathname);
      const res = createRedirect(url);
      res.cookies.delete(MW_CACHE_COOKIE);
      return res;
    }
    supabaseResponse.cookies.delete(MW_CACHE_COOKIE);
    return supabaseResponse;
  }

  // If logged in, fetch user profile role for routing protection
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single();

  const role = profile?.role || 'learner';
  const active = profile ? Boolean(profile.is_active) : true;

  // Cache verified role/active state in short-lived signed HttpOnly cookie
  const payloadB64 = btoa(
    JSON.stringify({ uid: user.id, role, active, exp: Date.now() + MW_CACHE_TTL_MS })
  );
  const sigHex = await signPayload(payloadB64, secret);
  supabaseResponse.cookies.set(MW_CACHE_COOKIE, `${payloadB64}.${sigHex}`, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 180,
  });

  // If account is inactive
  if (!active && pathname !== '/inactive') {
    const url = request.nextUrl.clone();
    url.pathname = '/inactive';
    return createRedirect(url);
  }

  // Strict Role Isolation
  if (pathname.startsWith('/admin') && role !== 'admin') {
    const url = request.nextUrl.clone();
    url.pathname = '/learner';
    return createRedirect(url);
  }

  if (pathname.startsWith('/learner') && role === 'admin') {
    const url = request.nextUrl.clone();
    url.pathname = '/admin';
    return createRedirect(url);
  }

  // Redirect from login or root when already authenticated
  if (pathname === '/login' || pathname === '/') {
    const url = request.nextUrl.clone();
    url.search = '';
    url.pathname = role === 'admin' ? '/admin' : '/learner';
    return createRedirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
