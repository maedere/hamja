import { NextResponse } from 'next/server';
import { getUserByPhone, getUserByUsername } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { toEnglishDigitsServer, validateIranianMobile } from '@/lib/security';

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`check-avail:ip:${ip}`, 40, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `تعداد درخواست‌های بررسی بیش از حد مجاز بوده است. لطفاً ${Math.ceil(limit.retryAfterSec / 60)} دقیقه دیگر تلاش کنید.`,
        },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const body = await req.json();

    let usernameTaken = false;
    let usernameError: string | null = null;
    if (typeof body.username === 'string' && body.username.trim().length > 0) {
      const cleanUsername = toEnglishDigitsServer(body.username).trim().toLowerCase();
      if (!/^[a-z0-9_.]{3,30}$/.test(cleanUsername)) {
        usernameError = 'نام کاربری باید بین ۳ تا ۳۰ کاراکتر و شامل حروف انگلیسی، عدد، نقطه یا آندرلاین باشد.';
      } else {
        const existingByUsername = await getUserByUsername(cleanUsername);
        if (existingByUsername && existingByUsername.username?.toLowerCase() === cleanUsername) {
          usernameTaken = true;
          usernameError = 'این نام کاربری قبلاً توسط کاربر دیگری انتخاب شده است.';
        }
      }
    }

    let phoneValid = true;
    let phoneTaken = false;
    let phoneError: string | null = null;
    if (typeof body.phone === 'string' && body.phone.trim().length > 0) {
      const phoneCheck = validateIranianMobile(body.phone);
      if (!phoneCheck.valid) {
        phoneValid = false;
        phoneError = phoneCheck.error || 'شماره موبایل وارد شده معتبر نیست.';
      } else {
        const existingByPhone = await getUserByPhone(phoneCheck.normalized);
        if (existingByPhone) {
          phoneTaken = true;
          phoneError = 'این شماره موبایل قبلاً در هم‌بام ثبت شده است. لطفاً وارد حساب خود شوید یا شماره دیگری وارد کنید.';
        }
      }
    }

    return NextResponse.json({
      success: true,
      usernameTaken,
      usernameError,
      phoneValid,
      phoneTaken,
      phoneError,
    });
  } catch (error: any) {
    console.error('API POST /api/auth/check-availability error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در بررسی اطلاعات ثبت‌نام' },
      { status: 500 }
    );
  }
}
