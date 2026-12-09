import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  buildCookieOptions,
  createAdminSessionToken,
  getAdminSession,
  verifyAdminCredentials,
} from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(req: Request) {
  const session = getAdminSession(req);
  if (!session) {
    return NextResponse.json(
      { success: true, authenticated: false },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  }
  return NextResponse.json(
    { success: true, authenticated: true, username: session.sub },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`admin-login:ip:${ip}`, 6, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `تعداد تلاش‌های ورود ادمین بیش از حد مجاز بوده است. لطفاً ${limit.retryAfterSec} ثانیه دیگر تلاش کنید.`,
        },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!verifyAdminCredentials(username, password)) {
      return NextResponse.json(
        { success: false, error: 'نام کاربری یا رمز عبور ادمین نادرست است.' },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ success: true, authenticated: true });
    res.cookies.set(
      ADMIN_SESSION_COOKIE,
      createAdminSessionToken(username || 'admin'),
      buildCookieOptions(60 * 60 * 12)
    );
    return res;
  } catch (error) {
    console.error('API POST /api/admin/auth error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در احراز هویت ادمین' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true, authenticated: false });
  res.cookies.set(ADMIN_SESSION_COOKIE, '', buildCookieOptions(0));
  return res;
}
