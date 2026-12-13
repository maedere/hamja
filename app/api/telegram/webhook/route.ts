import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getAllUsers, updateUser } from '@/lib/db';
import { getSiteUrl } from '@/lib/seo';
import { escapeHtml, sendTelegramMessage } from '@/lib/user-notifications';

function verifyWebhookSecret(req: Request): boolean {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) return true;
  const received = req.headers.get('x-telegram-bot-api-secret-token') || '';
  const bufA = crypto.createHash('sha256').update(received).digest();
  const bufB = crypto.createHash('sha256').update(expectedSecret).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: Request) {
  try {
    if (!verifyWebhookSecret(req)) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const update = await req.json().catch(() => null);
    const message = update?.message;
    const chatId = message?.chat?.id !== undefined ? String(message.chat.id) : '';
    const text = typeof message?.text === 'string' ? message.text.trim() : '';

    if (!chatId || !text) {
      return NextResponse.json({ ok: true });
    }

    const siteUrl = getSiteUrl();
    const tgUsername =
      typeof message?.from?.username === 'string' ? message.from.username.trim() : '';

    if (text.startsWith('/start')) {
      const parts = text.split(/\s+/);
      const token = parts[1]?.trim();

      if (!token) {
        await sendTelegramMessage(
          chatId,
          [
            `سلام! به ربات اطلاع‌رسانی <b>هم‌بام</b> خوش آمدید.`,
            `برای اتصال این ربات به حساب کاربری خود، وارد پروفایل یا صفحه درخواست‌ها در سایت هم‌بام شوید و دکمه «اتصال تلگرام» را بزنید:`,
            `🔗 <a href="${escapeHtml(`${siteUrl}/profile`)}">ورود به پروفایل هم‌بام</a>`,
          ].join('\n')
        );
        return NextResponse.json({ ok: true });
      }

      const users = await getAllUsers();
      const matchedUser = users.find(
        (u) => u.verification_docs?.notification_settings?.telegram_link_token === token
      );

      const expiresAt =
        matchedUser?.verification_docs?.notification_settings?.telegram_link_token_expires_at;
      const isExpired = expiresAt ? Date.parse(expiresAt) <= Date.now() : false;

      if (!matchedUser || isExpired) {
        await sendTelegramMessage(
          chatId,
          [
            `⚠️ لینک اتصال شما نامعتبر یا منقضی شده است.`,
            `لطفاً به صفحه پروفایل یا درخواست‌ها در هم‌بام بروید و دوباره دکمه «اتصال تلگرام» را بزنید:`,
            `🔗 <a href="${escapeHtml(`${siteUrl}/profile`)}">صفحه پروفایل هم‌بام</a>`,
          ].join('\n')
        );
        return NextResponse.json({ ok: true });
      }

      const existingNs = {
        ...(matchedUser.verification_docs?.notification_settings || {}),
      };
      delete existingNs.telegram_link_token;
      delete existingNs.telegram_link_token_expires_at;

      await updateUser(matchedUser.id, {
        telegram_chat_id: chatId,
        telegram_username: tgUsername,
        telegram_linked_at: new Date().toISOString(),
        verification_docs: {
          ...(matchedUser.verification_docs || {}),
          notification_settings: existingNs,
        },
      });

      await sendTelegramMessage(
        chatId,
        [
          `✅ <b>سلام ${escapeHtml(matchedUser.full_name || 'دوست عزیز')}!</b>`,
          `حساب کاربری هم‌بام شما با موفقیت به ربات تلگرام متصل شد.`,
          `از این پس هنگام دریافت درخواست جدید، تغییر وضعیت درخواست (تأیید یا رد) و نتیجه بررسی مدارک هویتی، فوراً از همینجا باخبر می‌شوید.`,
          `\n🔗 <a href="${escapeHtml(`${siteUrl}/requests`)}">مشاهده صندوق درخواست‌ها</a>`,
        ].join('\n')
      );

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('API POST /api/telegram/webhook error:', error);
    return NextResponse.json({ ok: true });
  }
}
