import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getUserById, updateUser } from '@/lib/db';
import { getUserSession, sanitizeUserForSelfOrAdmin } from '@/lib/security';
import {
  buildTelegramDeepLink,
  getTelegramBotUsername,
  isTelegramBotConfigured,
} from '@/lib/user-notifications';

export async function GET(req: Request) {
  const userSession = getUserSession(req);
  const botConfigured = isTelegramBotConfigured();
  const botUsername = getTelegramBotUsername();

  if (!userSession) {
    return NextResponse.json({
      success: true,
      botConfigured,
      botUsername,
      connected: false,
    });
  }

  const user = await getUserById(userSession.uid);
  return NextResponse.json({
    success: true,
    botConfigured,
    botUsername,
    connected: Boolean(user?.telegram_chat_id),
    telegramUsername: user?.telegram_username || undefined,
    telegramLinkedAt: user?.telegram_linked_at || undefined,
  });
}

export async function POST(req: Request) {
  try {
    const userSession = getUserSession(req);
    if (!userSession) {
      return NextResponse.json(
        { success: false, error: 'برای اتصال تلگرام ابتدا وارد حساب کاربری خود شوید.' },
        { status: 401 }
      );
    }

    const user = await getUserById(userSession.uid);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'حساب کاربری یافت نشد.' },
        { status: 404 }
      );
    }

    const token = `hl_${crypto.randomBytes(12).toString('hex')}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await updateUser(user.id, {
      verification_docs: {
        ...(user.verification_docs || {}),
        notification_settings: {
          ...(user.verification_docs?.notification_settings || {}),
          telegram_link_token: token,
          telegram_link_token_expires_at: expiresAt,
        },
      },
    });

    const botConfigured = isTelegramBotConfigured();
    const botUsername = getTelegramBotUsername();
    const linkUrl = buildTelegramDeepLink(token);

    return NextResponse.json({
      success: true,
      botConfigured,
      botUsername,
      linkUrl,
      token,
    });
  } catch (error) {
    console.error('API POST /api/telegram/link error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در ساخت لینک اتصال تلگرام.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const userSession = getUserSession(req);
    if (!userSession) {
      return NextResponse.json(
        { success: false, error: 'ابتدا وارد حساب کاربری خود شوید.' },
        { status: 401 }
      );
    }

    const updatedUser = await updateUser(userSession.uid, {
      telegram_chat_id: '',
      telegram_username: '',
      telegram_linked_at: '',
    });

    if (!updatedUser) {
      return NextResponse.json(
        { success: false, error: 'حساب کاربری یافت نشد.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: sanitizeUserForSelfOrAdmin(updatedUser),
    });
  } catch (error) {
    console.error('API DELETE /api/telegram/link error:', error);
    return NextResponse.json(
      { success: false, error: 'خطا در قطع اتصال تلگرام.' },
      { status: 500 }
    );
  }
}
