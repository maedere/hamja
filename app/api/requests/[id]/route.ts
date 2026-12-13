import { NextResponse } from 'next/server';
import { getRequestById, getUserById, updateRequestStatus } from '@/lib/db';
import { getAdminSession, getUserSession } from '@/lib/security';
import { RequestStatus } from '@/types/database';
import { notifyUserRequestStatusChanged } from '@/lib/user-notifications';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const adminSession = getAdminSession(req);
    const userSession = getUserSession(req);

    if (!adminSession && !userSession) {
      return NextResponse.json(
        { success: false, error: 'برای تغییر وضعیت درخواست ابتدا وارد حساب کاربری خود شوید.' },
        { status: 401 }
      );
    }

    const { status, exact_address_unlocked, host_response_note } = await req.json();

    if (!status) {
      return NextResponse.json(
        { success: false, error: 'وضعیت جدید درخواست الزامی است.' },
        { status: 400 }
      );
    }

    const existing = await getRequestById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'درخواست مورد نظر یافت نشد.' },
        { status: 404 }
      );
    }

    if (!adminSession && userSession) {
      const actor = await getUserById(userSession.uid);
      if (!actor) {
        return NextResponse.json(
          { success: false, error: 'حساب کاربری معتبر نیست.' },
          { status: 401 }
        );
      }

      const actorKeys = new Set<string>([actor.id]);
      if (actor.username) actorKeys.add(actor.username);
      if (actor.phone) actorKeys.add(actor.phone);

      const isSender = actorKeys.has(existing.sender_id);
      const isReceiver = actorKeys.has(existing.receiver_id);

      if (!isSender && !isReceiver) {
        return NextResponse.json(
          { success: false, error: 'شما مجاز به تغییر این درخواست نیستید.' },
          { status: 403 }
        );
      }

      const targetStatus = status as RequestStatus;
      if (targetStatus === 'accepted' || targetStatus === 'declined') {
        if (!isReceiver) {
          return NextResponse.json(
            { success: false, error: 'فقط گیرنده درخواست می‌تواند آن را بپذیرد یا رد کند.' },
            { status: 403 }
          );
        }
        if (actor.verification_status !== 'approved' && !actor.is_identity_verified) {
          return NextResponse.json(
            {
              success: false,
              error: 'برای تأیید یا رد درخواست ابتدا باید احراز هویت خود را تکمیل کنید.',
            },
            { status: 403 }
          );
        }
        if (existing.status !== 'pending') {
          return NextResponse.json(
            { success: false, error: 'این درخواست قبلاً تعیین وضعیت شده است.' },
            { status: 400 }
          );
        }
      } else if (targetStatus === 'completed') {
        if (existing.status !== 'accepted' && existing.status !== 'completed') {
          return NextResponse.json(
            { success: false, error: 'ثبت تجربه فقط برای اقامت‌های پذیرفته‌شده مجاز است.' },
            { status: 400 }
          );
        }
      } else if (targetStatus === 'canceled') {
        if (existing.status !== 'pending' && existing.status !== 'accepted') {
          return NextResponse.json(
            { success: false, error: 'امکان لغو این درخواست وجود ندارد.' },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json(
          { success: false, error: 'تغییر به این وضعیت مجاز نیست.' },
          { status: 403 }
        );
      }
    }

    const updated = await updateRequestStatus(
      id,
      status,
      exact_address_unlocked,
      host_response_note
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'درخواست مورد نظر یافت نشد.' },
        { status: 404 }
      );
    }

    if (status === 'accepted' || status === 'declined') {
      const senderUser = await getUserById(existing.sender_id).catch(() => null);
      if (senderUser) {
        const actorName = existing.receiver_name || 'کاربر مقابل';
        await notifyUserRequestStatusChanged({
          sender: senderUser,
          receiverName: actorName,
          request: updated,
        }).catch((err) =>
          console.error('User request-status notification error:', err)
        );
      }
    }

    return NextResponse.json({ success: true, request: updated });
  } catch (error: any) {
    console.error('API PATCH /api/requests/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در به‌روزرسانی وضعیت درخواست' },
      { status: 500 }
    );
  }
}
