import { NextResponse } from 'next/server';
import { getUserById, getUserByPhone, updateUser, deleteUser } from '@/lib/db';
import { notifyAdminUserUpdated } from '@/lib/admin-email';
import { UserProfile } from '@/types/database';
import {
  getAdminSession,
  getUserSession,
  hashPassword,
  sanitizeUserForPublic,
  sanitizeUserForSelfOrAdmin,
  toEnglishDigitsServer,
  validateIranianMobile,
  validateOptionalEmail,
} from '@/lib/security';

const SELF_UPDATABLE_FIELDS = new Set<keyof UserProfile>([
  'full_name',
  'city',
  'province',
  'age',
  'job_education',
  'avatar_url',
  'email',
  'instagram',
  'can_host',
  'role',
  'hosting_status',
  'max_guests',
  'guest_preference',
  'sleeping_arrangement',
  'amenities',
  'neighborhood_name',
  'home_description',
  'home_photos',
  'house_rules',
  'target_destination',
  'target_travel_dates',
  'target_guests_count',
  'bio_headline',
  'about_me',
  'interests',
  'languages',
  'favorite_destinations',
  'is_paused',
  'paused_at',
  'previous_hosting_status',
  'last_active',
  'phone',
  'password',
]);

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminSession = getAdminSession(req);
  const userSession = getUserSession(req);
  try {
    const { id } = await params;
    const user = await getUserById(id);

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'کاربر یافت نشد' },
        { status: 404 }
      );
    }

    const isOwnerOrAdmin = Boolean(adminSession || (userSession && userSession.uid === id));

    return NextResponse.json({
      success: true,
      user: isOwnerOrAdmin ? sanitizeUserForSelfOrAdmin(user) : sanitizeUserForPublic(user),
    });
  } catch (error: any) {
    console.error('API GET /api/users/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در دریافت اطلاعات کاربر' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const adminSession = getAdminSession(req);
    const userSession = getUserSession(req);

    if (!adminSession && !userSession) {
      return NextResponse.json(
        { success: false, error: 'برای ویرایش پروفایل ابتدا وارد حساب کاربری خود شوید.' },
        { status: 401 }
      );
    }

    if (!adminSession && userSession?.uid !== id) {
      return NextResponse.json(
        { success: false, error: 'شما مجاز به ویرایش پروفایل کاربر دیگری نیستید.' },
        { status: 403 }
      );
    }

    const rawUpdates = await req.json();

    const previousUser = await getUserById(id);
    if (!previousUser) {
      return NextResponse.json(
        { success: false, error: 'کاربر برای به‌روزرسانی یافت نشد' },
        { status: 404 }
      );
    }

    const updates: Partial<UserProfile> = {};
    for (const [key, value] of Object.entries(rawUpdates || {})) {
      if (adminSession || SELF_UPDATABLE_FIELDS.has(key as keyof UserProfile)) {
        (updates as Record<string, unknown>)[key] = value;
      }
    }

    // Never allow client to overwrite id or created_at
    delete updates.id;
    delete updates.created_at;

    // Validate & hash password if changed, otherwise remove empty/undefined
    if (updates.password !== undefined) {
      const cleanPass = toEnglishDigitsServer(
        typeof updates.password === 'string' ? updates.password : ''
      ).trim();
      if (!cleanPass) {
        delete updates.password;
      } else if (cleanPass.length < 4 || cleanPass.length > 128) {
        return NextResponse.json(
          { success: false, error: 'رمز عبور باید حداقل ۴ کاراکتر باشد.' },
          { status: 400 }
        );
      } else {
        updates.password = hashPassword(cleanPass);
      }
    }

    // Validate & check uniqueness if phone is updated
    if (updates.phone !== undefined) {
      const phoneCheck = validateIranianMobile(updates.phone);
      if (!phoneCheck.valid) {
        return NextResponse.json(
          { success: false, error: phoneCheck.error },
          { status: 400 }
        );
      }
      const existingByPhone = await getUserByPhone(phoneCheck.normalized);
      if (existingByPhone && existingByPhone.id !== id) {
        return NextResponse.json(
          { success: false, error: 'این شماره موبایل قبلاً توسط کاربر دیگری ثبت شده است.' },
          { status: 400 }
        );
      }
      updates.phone = phoneCheck.normalized;
    }

    // Validate avatar_url if updated
    if (updates.avatar_url !== undefined) {
      if (typeof updates.avatar_url !== 'string') {
        return NextResponse.json(
          { success: false, error: 'فرمت تصویر پروفایل معتبر نیست.' },
          { status: 400 }
        );
      }
      const cleanAvatar = updates.avatar_url.trim();
      if (!cleanAvatar) {
        updates.avatar_url = '/images/default-avatar.png';
      } else if (cleanAvatar.length > 1_500_000) {
        return NextResponse.json(
          { success: false, error: 'حجم تصویر پروفایل بیش از حد مجاز است.' },
          { status: 400 }
        );
      } else if (
        !cleanAvatar.startsWith('data:image/') &&
        !cleanAvatar.startsWith('/images/') &&
        !cleanAvatar.startsWith('https://') &&
        !cleanAvatar.startsWith('http://')
      ) {
        return NextResponse.json(
          { success: false, error: 'آدرس یا فرمت تصویر پروفایل معتبر نیست.' },
          { status: 400 }
        );
      } else {
        updates.avatar_url = cleanAvatar;
      }
    }

    // Validate & normalize optional email if updated
    if (updates.email !== undefined) {
      if (updates.email !== null && typeof updates.email !== 'string') {
        return NextResponse.json(
          { success: false, error: 'فرمت ایمیل وارد شده معتبر نیست.' },
          { status: 400 }
        );
      }
      const emailCheck = validateOptionalEmail(updates.email);
      if (!emailCheck.valid) {
        return NextResponse.json(
          { success: false, error: emailCheck.error },
          { status: 400 }
        );
      }
      updates.email = emailCheck.normalized;
    }

    const updatedUser = await updateUser(id, updates);

    if (!updatedUser) {
      return NextResponse.json(
        { success: false, error: 'کاربر برای به‌روزرسانی یافت نشد' },
        { status: 404 }
      );
    }

    await notifyAdminUserUpdated(previousUser, updatedUser, updates).catch((err) =>
      console.error('Admin user-update email error:', err)
    );

    return NextResponse.json({
      success: true,
      user: sanitizeUserForSelfOrAdmin(updatedUser),
    });
  } catch (error: any) {
    console.error('API PUT /api/users/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در ویرایش اطلاعات کاربر' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const adminSession = getAdminSession(req);
    const userSession = getUserSession(req);

    if (!adminSession && !userSession) {
      return NextResponse.json(
        { success: false, error: 'احراز هویت برای حذف حساب کاربری الزامی است.' },
        { status: 401 }
      );
    }

    if (!adminSession && userSession?.uid !== id) {
      return NextResponse.json(
        { success: false, error: 'دسترسی غیرمجاز برای حذف این حساب کاربری.' },
        { status: 403 }
      );
    }

    await deleteUser(id);
    return NextResponse.json({ success: true, message: 'کاربر با موفقیت حذف شد' });
  } catch (error: any) {
    console.error('API DELETE /api/users/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در حذف کاربر' },
      { status: 500 }
    );
  }
}
