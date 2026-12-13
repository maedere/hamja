import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getAllUsers, createUser, getUserByUsername, getUserByPhone } from '@/lib/db';
import { UserProfile } from '@/types/database';
import { DEFAULT_AVATAR } from '@/lib/persian-utils';
import { notifyAdminNewUser } from '@/lib/admin-email';
import {
  USER_SESSION_COOKIE,
  buildCookieOptions,
  createUserSessionToken,
  getAdminSession,
  getUserSession,
  hashPassword,
  sanitizeUserForPublic,
  sanitizeUserForSelfOrAdmin,
  toEnglishDigitsServer,
  validateIranianMobile,
  validateOptionalEmail,
} from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(req: Request) {
  const adminSession = getAdminSession(req);
  const userSession = getUserSession(req);
  try {
    const users = await getAllUsers({
      includeSensitiveDocs: Boolean(adminSession),
    });

    const safeUsers = users.map((u) => {
      if (adminSession || (userSession && userSession.uid === u.id)) {
        return sanitizeUserForSelfOrAdmin(u);
      }
      return sanitizeUserForPublic(u);
    });

    const isAuthenticated = Boolean(adminSession || userSession);

    return NextResponse.json(
      { success: true, users: safeUsers },
      {
        headers: {
          'Cache-Control': isAuthenticated
            ? 'no-store, no-cache, must-revalidate, proxy-revalidate'
            : 'public, max-age=0, s-maxage=60, stale-while-revalidate=120',
          Vary: 'Cookie',
        },
      }
    );
  } catch (error: any) {
    console.error('API GET /api/users error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در بارگذاری کاربران' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`register:ip:${ip}`, 5, 30 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `تعداد تلاش‌های ثبت‌نام از این آی‌پی بیش از حد مجاز بوده است. لطفاً ${Math.ceil(limit.retryAfterSec / 60)} دقیقه دیگر تلاش کنید.`,
        },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const body = await req.json();

    // 1. Validate & normalize username
    const cleanUsername = toEnglishDigitsServer(typeof body.username === 'string' ? body.username : '')
      .trim()
      .toLowerCase();

    if (!cleanUsername || !/^[a-z0-9_.]{3,30}$/.test(cleanUsername)) {
      return NextResponse.json(
        {
          success: false,
          error: 'نام کاربری باید بین ۳ تا ۳۰ کاراکتر و شامل حروف انگلیسی، عدد، نقطه یا آندرلاین باشد.',
        },
        { status: 400 }
      );
    }

    // 2. Validate password
    const cleanPassword = toEnglishDigitsServer(typeof body.password === 'string' ? body.password : '').trim();
    if (!cleanPassword || cleanPassword.length < 4 || cleanPassword.length > 128) {
      return NextResponse.json(
        { success: false, error: 'رمز عبور باید حداقل ۴ کاراکتر باشد.' },
        { status: 400 }
      );
    }

    // 3. Validate Iranian mobile phone number
    const phoneCheck = validateIranianMobile(body.phone);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error },
        { status: 400 }
      );
    }

    // 4. Validate required profile fields & optional email
    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    if (!fullName || !city) {
      return NextResponse.json(
        { success: false, error: 'وارد کردن نام و نام خانوادگی و شهر سکونت الزامی است.' },
        { status: 400 }
      );
    }

    const emailCheck = validateOptionalEmail(body.email);
    if (!emailCheck.valid) {
      return NextResponse.json(
        { success: false, error: emailCheck.error },
        { status: 400 }
      );
    }

    // 5. Check duplicate username
    const existingByUsername = await getUserByUsername(cleanUsername);
    if (existingByUsername && existingByUsername.username?.toLowerCase() === cleanUsername) {
      return NextResponse.json(
        { success: false, error: 'این نام کاربری قبلاً توسط شخص دیگری انتخاب شده است.' },
        { status: 400 }
      );
    }

    // 6. Check duplicate phone number
    const existingByPhone = await getUserByPhone(phoneCheck.normalized);
    if (existingByPhone) {
      return NextResponse.json(
        { success: false, error: 'این شماره موبایل قبلاً در هم‌بام ثبت شده است. لطفاً وارد حساب خود شوید.' },
        { status: 400 }
      );
    }

    // 7. Build sanitized new user profile (never trust verification/privilege flags from client)
    const generatedId = `user-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const hashedPassword = hashPassword(cleanPassword);

    const newUser: UserProfile = {
      id: generatedId,
      full_name: fullName,
      username: cleanUsername,
      password: hashedPassword,
      phone: phoneCheck.normalized,
      email: emailCheck.normalized || undefined,
      instagram: typeof body.instagram === 'string' && body.instagram.trim() ? body.instagram.trim() : undefined,
      city,
      province: typeof body.province === 'string' ? body.province.trim() : undefined,
      age: typeof body.age === 'number' ? body.age : undefined,
      job_education: typeof body.job_education === 'string' ? body.job_education.trim() : undefined,
      avatar_url: typeof body.avatar_url === 'string' && body.avatar_url ? body.avatar_url : DEFAULT_AVATAR,
      can_host: typeof body.can_host === 'boolean' ? body.can_host : body.role !== 'traveler',
      role: body.role === 'host' || body.role === 'traveler' || body.role === 'both' ? body.role : 'both',
      hosting_status:
        body.hosting_status === 'ready_for_hosting' ||
        body.hosting_status === 'not_hosting' ||
        body.hosting_status === 'traveling'
          ? body.hosting_status
          : body.role === 'traveler'
          ? 'not_hosting'
          : 'ready_for_hosting',
      max_guests: typeof body.max_guests === 'number' ? body.max_guests : undefined,
      guest_preference: body.guest_preference,
      sleeping_arrangement: body.sleeping_arrangement,
      amenities: Array.isArray(body.amenities) ? body.amenities : undefined,
      neighborhood_name: typeof body.neighborhood_name === 'string' ? body.neighborhood_name : undefined,
      home_description: typeof body.home_description === 'string' ? body.home_description : undefined,
      home_photos: Array.isArray(body.home_photos) ? body.home_photos : undefined,
      house_rules: Array.isArray(body.house_rules) ? body.house_rules : [],
      target_destination: typeof body.target_destination === 'string' ? body.target_destination : undefined,
      target_travel_dates: typeof body.target_travel_dates === 'string' ? body.target_travel_dates : undefined,
      target_guests_count: typeof body.target_guests_count === 'number' ? body.target_guests_count : undefined,
      bio_headline: typeof body.bio_headline === 'string' ? body.bio_headline : undefined,
      about_me: typeof body.about_me === 'string' ? body.about_me : undefined,
      interests: Array.isArray(body.interests) ? body.interests : undefined,
      languages: Array.isArray(body.languages) ? body.languages : undefined,
      favorite_destinations: Array.isArray(body.favorite_destinations) ? body.favorite_destinations : undefined,
      agreed_to_provide_id: Boolean(body.agreed_to_provide_id),
      agreed_to_respect_house_rules: Boolean(body.agreed_to_respect_house_rules),
      agreed_to_hamja_terms: Boolean(body.agreed_to_hamja_terms),
      member_since_year: '۱۴۰۵',
      response_rate_percent: 100,
      hosting_count: 0,
      verification_status: 'unverified',
      is_identity_verified: false,
      last_active: 'همین الان',
      created_at: new Date().toISOString(),
    };

    const savedUser = await createUser(newUser);
    await notifyAdminNewUser(savedUser).catch((err) =>
      console.error('Admin new-user email error:', err)
    );

    const res = NextResponse.json(
      { success: true, user: sanitizeUserForSelfOrAdmin(savedUser) },
      { status: 201 }
    );
    res.cookies.set(
      USER_SESSION_COOKIE,
      createUserSessionToken(savedUser.id),
      buildCookieOptions(60 * 60 * 24 * 30)
    );
    return res;
  } catch (error: any) {
    console.error('API POST /api/users error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'خطا در ثبت اطلاعات کاربر در دیتابیس' },
      { status: 500 }
    );
  }
}
