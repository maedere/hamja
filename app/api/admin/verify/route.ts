import { NextResponse } from 'next/server';
import { updateUser } from '@/lib/db';
import { VerificationStatus } from '@/types/database';
import { notifyAdminVerificationSubmitted } from '@/lib/admin-email';
import { notifyUserVerificationDecision } from '@/lib/user-notifications';
import { getAdminSession, getUserSession, sanitizeUserForSelfOrAdmin } from '@/lib/security';

export async function POST(req: Request) {
  try {
    const { userId, action, reason, docs } = await req.json();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'شناسه کاربر الزامی است.' },
        { status: 400 }
      );
    }

    const adminSession = getAdminSession(req);
    const userSession = getUserSession(req);

    let updates: any = {};

    if (action === 'submit_docs') {
      if (!adminSession && (!userSession || userSession.uid !== userId)) {
        return NextResponse.json(
          { success: false, error: 'برای ارسال مدارک هویتی ابتدا وارد حساب کاربری خود شوید.' },
          { status: 401 }
        );
      }

      if (!docs?.nationalCardUrl || !docs?.selfieWithCardUrl) {
        return NextResponse.json(
          { success: false, error: 'ارسال تصویر کارت ملی و سلفی همراه با کارت الزامی است.' },
          { status: 400 }
        );
      }

      updates = {
        verification_status: 'pending',
        is_identity_verified: false,
        rejection_reason: undefined,
        verification_docs: {
          national_card_url: docs?.nationalCardUrl,
          selfie_with_card_url: docs?.selfieWithCardUrl,
          submitted_at: new Date().toLocaleDateString('fa-IR'),
          rejection_reason: undefined,
        },
      };
    } else if (action === 'approve') {
      if (!adminSession) {
        return NextResponse.json(
          { success: false, error: 'دسترسی غیرمجاز. تایید هویت فقط توسط ادمین مجاز است.' },
          { status: 403 }
        );
      }
      updates = {
        verification_status: 'approved' as VerificationStatus,
        is_identity_verified: true,
        rejection_reason: undefined,
      };
    } else if (action === 'reject') {
      if (!adminSession) {
        return NextResponse.json(
          { success: false, error: 'دسترسی غیرمجاز. رد مدارک فقط توسط ادمین مجاز است.' },
          { status: 403 }
        );
      }
      updates = {
        verification_status: 'rejected' as VerificationStatus,
        is_identity_verified: false,
        rejection_reason: reason || 'عدم وضوح مدارک هویتی ارسال شده',
        verification_docs: {
          submitted_at: new Date().toLocaleDateString('fa-IR'),
          rejection_reason: reason || 'عدم وضوح مدارک هویتی ارسال شده',
        },
      };
    } else {
      return NextResponse.json(
        { success: false, error: 'عملیات نامعتبر است.' },
        { status: 400 }
      );
    }

    const updatedUser = await updateUser(userId, updates);
    if (!updatedUser) {
      return NextResponse.json(
        { success: false, error: 'کاربر یافت نشد.' },
        { status: 404 }
      );
    }

    if (action === 'submit_docs' && updatedUser) {
      await notifyAdminVerificationSubmitted(updatedUser, docs).catch((err) =>
        console.error('Admin verification-docs email error:', err)
      );
    } else if ((action === 'approve' || action === 'reject') && updatedUser) {
      await notifyUserVerificationDecision({
        user: updatedUser,
        decision: action === 'approve' ? 'approved' : 'rejected',
        reason,
      }).catch((err) =>
        console.error('User verification-decision notification error:', err)
      );
    }

    return NextResponse.json({
      success: true,
      user: sanitizeUserForSelfOrAdmin(updatedUser),
    });
  } catch (error: any) {
    console.error('API POST /api/admin/verify error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در تغییر وضعیت احراز هویت' },
      { status: 500 }
    );
  }
}
