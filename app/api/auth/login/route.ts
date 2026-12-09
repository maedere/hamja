import { NextResponse } from 'next/server';
import { getUserByUsername, updateUser } from '@/lib/db';
import {
  USER_SESSION_COOKIE,
  buildCookieOptions,
  createUserSessionToken,
  hashPassword,
  sanitizeUserForSelfOrAdmin,
  toEnglishDigitsServer,
  verifyPassword,
} from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 15, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `تعداد تلاش‌های ورود بیش از حد مجاز بوده است. لطفاً ${ipLimit.retryAfterSec} ثانیه دیگر دوباره تلاش کنید.`,
        },
        { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const rawIdentifier = typeof body.identifier === 'string' ? body.identifier : '';
    const rawPassword = typeof body.password === 'string' ? body.password : '';

    const cleanIdentifier = toEnglishDigitsServer(rawIdentifier).trim().toLowerCase();
    const cleanPassword = toEnglishDigitsServer(rawPassword).trim();

    if (!cleanIdentifier || !cleanPassword) {
      return NextResponse.json(
        { success: false, error: 'لطفاً نام کاربری و رمز عبور را وارد کنید.' },
        { status: 400 }
      );
    }

    const accountLimit = checkRateLimit(`login:id:${ip}:${cleanIdentifier}`, 8, 15 * 60 * 1000);
    if (!accountLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `به دلیل تلاش‌های ناموفق متوالی، ورود برای این حساب موقتاً محدود شد. لطفاً ${accountLimit.retryAfterSec} ثانیه دیگر تلاش کنید.`,
        },
        { status: 429, headers: { 'Retry-After': String(accountLimit.retryAfterSec) } }
      );
    }

    const user = await getUserByUsername(cleanIdentifier);

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'کاربری با این مشخصات یافت نشد.' },
        { status: 404 }
      );
    }

    const verification = verifyPassword(cleanPassword, user.password);
    if (!verification.valid) {
      return NextResponse.json(
        { success: false, error: 'رمز عبور وارد شده نادرست است.' },
        { status: 401 }
      );
    }

    // Transparently upgrade legacy plain-text passwords to scrypt hashes
    if (verification.needsRehash) {
      await updateUser(user.id, { password: hashPassword(cleanPassword) }).catch((err) =>
        console.error('Password rehash migration error:', err)
      );
    }

    const res = NextResponse.json({
      success: true,
      user: sanitizeUserForSelfOrAdmin(user),
    });

    res.cookies.set(
      USER_SESSION_COOKIE,
      createUserSessionToken(user.id),
      buildCookieOptions(60 * 60 * 24 * 30)
    );

    return res;
  } catch (error: any) {
    console.error('API POST /api/auth/login error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در فرآیند ورود به سیستم' },
      { status: 500 }
    );
  }
}
