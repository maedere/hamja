import { NextResponse } from 'next/server';
import { getUserById } from '@/lib/db';
import {
  USER_SESSION_COOKIE,
  buildCookieOptions,
  createUserSessionToken,
  getAdminSession,
  sanitizeUserForSelfOrAdmin,
} from '@/lib/security';

export async function POST(req: Request) {
  try {
    const adminSession = getAdminSession(req);
    if (!adminSession) {
      return NextResponse.json(
        { success: false, error: 'دسترسی غیرمجاز. فقط مدیر سایت مجاز است.' },
        { status: 403 }
      );
    }

    const { userId } = await req.json();
    if (!userId || typeof userId !== 'string') {
      return NextResponse.json(
        { success: false, error: 'شناسه کاربر الزامی است.' },
        { status: 400 }
      );
    }

    const user = await getUserById(userId);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'کاربر یافت نشد.' },
        { status: 404 }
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
  } catch (error) {
    console.error('API POST /api/admin/impersonate error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در تغییر نشست کاربر' },
      { status: 500 }
    );
  }
}
