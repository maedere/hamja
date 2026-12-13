import { NextResponse } from 'next/server';
import { getAllRequests, createRequest, getUserById } from '@/lib/db';
import { HostingRequest, UserProfile } from '@/types/database';
import {
  getAdminSession,
  getUserSession,
  sanitizeRequestForParticipant,
  sanitizeRequestForPublic,
} from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { notifyUserNewRequest } from '@/lib/user-notifications';

function isUserParticipant(r: HostingRequest, user: UserProfile): boolean {
  const keys = new Set<string>([user.id]);
  if (user.username) keys.add(user.username);
  if (user.phone) keys.add(user.phone);
  return keys.has(r.sender_id) || keys.has(r.receiver_id);
}

export async function GET(req: Request) {
  const adminSession = getAdminSession(req);
  const userSession = getUserSession(req);
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    const requests = await getAllRequests();

    const headers = {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    };

    if (adminSession) {
      const result = userId
        ? requests.filter((r) => r.sender_id === userId || r.receiver_id === userId)
        : requests;
      return NextResponse.json({ success: true, requests: result }, { headers });
    }

    const sessionUser = userSession ? await getUserById(userSession.uid) : null;

    if (userId) {
      const targetFiltered = requests.filter(
        (r) => r.sender_id === userId || r.receiver_id === userId
      );
      const safeFiltered = targetFiltered.flatMap((r) => {
        if (sessionUser && isUserParticipant(r, sessionUser)) {
          return [sanitizeRequestForParticipant(r)];
        }
        if (r.status === 'completed') {
          return [sanitizeRequestForPublic(r)];
        }
        return [];
      });
      return NextResponse.json({ success: true, requests: safeFiltered }, { headers });
    }

    const safeRequests = requests.flatMap((r) => {
      if (sessionUser && isUserParticipant(r, sessionUser)) {
        return [sanitizeRequestForParticipant(r)];
      }
      if (r.status === 'completed') {
        return [sanitizeRequestForPublic(r)];
      }
      return [];
    });

    return NextResponse.json({ success: true, requests: safeRequests }, { headers });
  } catch (error: any) {
    console.error('API GET /api/requests error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در بارگذاری درخواست‌های میزبانی' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`requests:ip:${ip}`, 20, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'تعداد درخواست‌های ارسالی بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const adminSession = getAdminSession(req);
    const userSession = getUserSession(req);

    if (!adminSession && !userSession) {
      return NextResponse.json(
        { success: false, error: 'برای ارسال درخواست میزبانی، لطفاً ابتدا وارد حساب کاربری خود شوید.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const effectiveSenderId = adminSession
      ? body.sender_id
      : userSession!.uid;

    if (!effectiveSenderId || !body.receiver_id) {
      return NextResponse.json(
        { success: false, error: 'مشخصات فرستنده و گیرنده الزامی است.' },
        { status: 400 }
      );
    }

    if (!adminSession && body.sender_id && body.sender_id !== userSession!.uid) {
      return NextResponse.json(
        { success: false, error: 'ارسال درخواست از طرف کاربر دیگر مجاز نیست.' },
        { status: 403 }
      );
    }

    if (effectiveSenderId === body.receiver_id) {
      return NextResponse.json(
        { success: false, error: 'ارسال درخواست به خود امکان‌پذیر نیست.' },
        { status: 400 }
      );
    }

    const sender = await getUserById(effectiveSenderId);
    if (!sender) {
      return NextResponse.json(
        { success: false, error: 'حساب کاربری فرستنده یافت نشد.' },
        { status: 404 }
      );
    }

    if (sender.is_paused) {
      return NextResponse.json(
        {
          success: false,
          error: 'حساب کاربری شما موقتاً غیرفعال است. برای ارسال درخواست ابتدا حساب خود را در پروفایل فعال کنید.',
        },
        { status: 403 }
      );
    }

    if (!adminSession && sender.verification_status !== 'approved') {
      return NextResponse.json(
        { success: false, error: 'برای ارسال درخواست میزبانی، هویت شما باید توسط ادمین تأیید شده باشد.' },
        { status: 403 }
      );
    }

    const receiver = await getUserById(body.receiver_id);
    if (!receiver) {
      return NextResponse.json(
        { success: false, error: 'کاربر مقصد یافت نشد.' },
        { status: 404 }
      );
    }

    if (receiver.is_paused) {
      return NextResponse.json(
        {
          success: false,
          error: 'این کاربر در حال حاضر حساب کاربری خود را موقتاً غیرفعال کرده و امکان دریافت درخواست جدید ندارد.',
        },
        { status: 403 }
      );
    }

    const isoCreatedAt =
      body.created_at && !isNaN(new Date(body.created_at).getTime())
        ? new Date(body.created_at).toISOString()
        : new Date().toISOString();

    const newRequest: HostingRequest = {
      id: body.id || `req-${Date.now()}`,
      sender_id: effectiveSenderId,
      sender_name: sender.full_name || body.sender_name,
      sender_avatar: sender.avatar_url || body.sender_avatar,
      sender_city: sender.city || body.sender_city,
      receiver_id: receiver.id,
      receiver_name: receiver.full_name || body.receiver_name,
      receiver_avatar: receiver.avatar_url || body.receiver_avatar,
      receiver_city: receiver.city || body.receiver_city,
      listing_id: body.listing_id,
      start_date: body.start_date,
      end_date: body.end_date,
      guest_count: Number(body.guest_count) || 1,
      message: typeof body.message === 'string' ? body.message : '',
      status: 'pending',
      request_type: body.request_type === 'host_invitation' ? 'host_invitation' : 'stay_request',
      exact_address_unlocked: body.exact_address_unlocked,
      created_at: isoCreatedAt,
    };

    const saved = await createRequest(newRequest);

    await notifyUserNewRequest({
      sender,
      receiver,
      request: saved,
    }).catch((err) => console.error('User new-request notification error:', err));

    return NextResponse.json(
      { success: true, request: sanitizeRequestForParticipant(saved) },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('API POST /api/requests error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در ثبت درخواست میزبانی در دیتابیس' },
      { status: 500 }
    );
  }
}
