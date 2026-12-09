import { NextResponse } from 'next/server';
import { clearAllUsers } from '@/lib/db';
import { getAdminSession } from '@/lib/security';

export async function POST(req: Request) {
  try {
    const adminSession = getAdminSession(req);
    if (!adminSession) {
      return NextResponse.json(
        { success: false, error: 'دسترسی غیرمجاز. فقط مدیر سایت مجاز به پاکسازی است.' },
        { status: 403 }
      );
    }

    await clearAllUsers();
    return NextResponse.json({
      success: true,
      message: 'تمام داده‌های دیتابیس با موفقیت بازنشانی شدند.',
    });
  } catch (error: any) {
    console.error('API POST /api/admin/clear error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در بازنشانی داده‌های دیتابیس' },
      { status: 500 }
    );
  }
}
