import nodemailer from 'nodemailer';
import { getSiteUrl, SITE_BRAND } from '@/lib/seo';
import { HostingRequest, UserProfile } from '@/types/database';
import { extractDeclineReason, toPersianDigits } from '@/lib/persian-utils';

export function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIranDateTime(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Tehran',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export interface UserNotificationChannelResult {
  sent: boolean;
  skipped?: boolean;
  provider?: 'smtp' | 'resend' | 'telegram';
  error?: string;
}

export interface UserNotificationResult {
  email: UserNotificationChannelResult;
  telegram: UserNotificationChannelResult;
}

function shouldSkipExternalSend(): boolean {
  return (
    process.env.NODE_ENV === 'test' &&
    process.env.HAMJA_FORCE_SEND_IN_TEST !== 'true'
  );
}

export function getTelegramBotUsername(): string {
  return (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');
}

export function isTelegramBotConfigured(): boolean {
  return Boolean(
    process.env.TELEGRAM_BOT_TOKEN?.trim() && getTelegramBotUsername()
  );
}

export function buildTelegramDeepLink(token: string): string | null {
  const botUsername = getTelegramBotUsername();
  if (!botUsername || !token) return null;
  return `https://t.me/${botUsername}?start=${encodeURIComponent(token)}`;
}

function wrapUserRtlEmailHtml(params: {
  badge: string;
  badgeColor: string;
  title: string;
  subtitle: string;
  bodyHtml: string;
  ctaUrl: string;
  ctaLabel: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
}): string {
  const {
    badge,
    badgeColor,
    title,
    subtitle,
    bodyHtml,
    ctaUrl,
    ctaLabel,
    secondaryUrl,
    secondaryLabel,
  } = params;

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:24px 12px;background-color:#FAF7F4;font-family:Tahoma,Arial,sans-serif;color:#1F2937;direction:rtl;text-align:right;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #EADFD5;border-radius:20px;overflow:hidden;">
    <div style="background:#FBF7F2;padding:20px 24px;border-bottom:1px solid #EADFD5;">
      <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:${badgeColor};color:#FFFFFF;font-size:12px;font-weight:bold;">
        ${escapeHtml(badge)}
      </span>
      <h1 style="margin:12px 0 6px;font-size:18px;line-height:1.5;color:#111827;">
        ${escapeHtml(title)}
      </h1>
      <p style="margin:0;font-size:13px;color:#6B7280;line-height:1.7;">
        ${escapeHtml(subtitle)}
      </p>
    </div>

    <div style="padding:22px 24px;font-size:13px;line-height:1.8;color:#374151;">
      ${bodyHtml}

      <div style="margin-top:24px;padding-top:18px;border-top:1px solid #F3EAE2;">
        <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 20px;background:#C25E38;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:13px;font-weight:bold;">
          ${escapeHtml(ctaLabel)}
        </a>
        ${
          secondaryUrl && secondaryLabel
            ? `<a href="${escapeHtml(secondaryUrl)}" style="display:inline-block;margin-right:10px;padding:11px 18px;background:#FAF7F4;color:#374151;border:1px solid #EADFD5;text-decoration:none;border-radius:12px;font-size:13px;font-weight:bold;">
                ${escapeHtml(secondaryLabel)}
              </a>`
            : ''
        }
      </div>
    </div>

    <div style="background:#FAF7F4;padding:14px 24px;border-top:1px solid #EADFD5;font-size:11px;color:#9CA3AF;line-height:1.6;">
      این پیام به صورت خودکار از سوی جامعه میزبانان و مسافران ${escapeHtml(SITE_BRAND.name)} برای شما ارسال شده است.
    </div>
  </div>
</body>
</html>`;
}

export async function sendUserEmail(params: {
  to?: string;
  subject: string;
  html: string;
  text: string;
}): Promise<UserNotificationChannelResult> {
  if (shouldSkipExternalSend()) {
    return { sent: false, skipped: true };
  }

  const toEmail = params.to?.trim();
  if (!toEmail) {
    return { sent: false, skipped: true };
  }

  const smtpPass =
    process.env.SMTP_APP_PASSWORD?.trim() ||
    process.env.GMAIL_APP_PASSWORD?.trim() ||
    process.env.SMTP_PASS?.trim();

  // Prefer SMTP (e.g. Gmail App Password) because it delivers to any user address at zero cost without requiring a custom domain.
  if (smtpPass) {
    try {
      const smtpUser =
        process.env.SMTP_USER?.trim() ||
        process.env.GMAIL_USER?.trim() ||
        process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
        SITE_BRAND.email;
      const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
      const port = Number(process.env.SMTP_PORT || 465);
      const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
        connectionTimeout: 6000,
        greetingTimeout: 6000,
        socketTimeout: 8000,
      });

      await transporter.sendMail({
        from: `"${SITE_BRAND.name} (${SITE_BRAND.englishName})" <${smtpUser}>`,
        to: toEmail,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });

      return { sent: true, provider: 'smtp' };
    } catch (err: unknown) {
      console.error('[user-notifications] SMTP send failed:', err);
    }
  }

  // Fallback to Resend only when a custom verified sender domain is configured
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim();
  const hasVerifiedCustomDomain = Boolean(resendFrom && !resendFrom.includes('onboarding@resend.dev'));

  if (resendApiKey && hasVerifiedCustomDomain) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [toEmail],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (response.ok) {
        return { sent: true, provider: 'resend' };
      }

      const errText = await response.text().catch(() => '');
      console.error('[user-notifications] Resend error:', response.status, errText);
      return { sent: false, provider: 'resend', error: `Resend HTTP ${response.status}` };
    } catch (err: unknown) {
      return {
        sent: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend error',
      };
    }
  }

  return { sent: false, skipped: true };
}

export async function sendTelegramMessage(
  chatId: string | undefined,
  htmlText: string
): Promise<UserNotificationChannelResult> {
  if (shouldSkipExternalSend()) {
    return { sent: false, skipped: true };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const cleanChatId = chatId?.trim();
  if (!token || !cleanChatId) {
    return { sent: false, skipped: true };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cleanChatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (response.ok) {
      return { sent: true, provider: 'telegram' };
    }

    const errText = await response.text().catch(() => '');
    console.error('[user-notifications] Telegram sendMessage error:', response.status, errText);
    return { sent: false, provider: 'telegram', error: `Telegram HTTP ${response.status}` };
  } catch (err: unknown) {
    console.error('[user-notifications] Telegram fetch failed:', err);
    return {
      sent: false,
      provider: 'telegram',
      error: err instanceof Error ? err.message : 'Telegram error',
    };
  }
}

export function buildNewRequestMessages(params: {
  sender: Pick<UserProfile, 'full_name' | 'city'>;
  receiver: Pick<UserProfile, 'full_name' | 'verification_status' | 'is_identity_verified'>;
  request: Pick<
    HostingRequest,
    'request_type' | 'start_date' | 'end_date' | 'guest_count' | 'message'
  >;
}) {
  const { sender, receiver, request } = params;
  const siteUrl = getSiteUrl();
  const isInvitation = request.request_type === 'host_invitation';
  const senderName = sender.full_name || 'یکی از اعضای هم‌بام';
  const isReceiverVerified = Boolean(
    receiver.is_identity_verified || receiver.verification_status === 'approved'
  );

  const actionLabel = isInvitation ? 'دعوت میزبانی جدید' : 'درخواست اقامت جدید';
  const subject = `${actionLabel} از طرف ${senderName} در هم‌بام`;
  const datesLine = `${toPersianDigits(request.start_date || '—')} تا ${toPersianDigits(request.end_date || '—')}`;
  const snippet = (request.message || '').trim().slice(0, 180);

  const unverifiedHint = !isReceiverVerified
    ? 'توجه: حساب شما هنوز احراز هویت نشده است؛ برای تأیید یا رد این درخواست، ابتدا مدارک هویتی خود را در صفحه پروفایل ارسال کنید.'
    : '';

  const html = wrapUserRtlEmailHtml({
    badge: actionLabel,
    badgeColor: '#C25E38',
    title: `${senderName} برای شما ${isInvitation ? 'دعوت میزبانی' : 'درخواست اقامت'} ارسال کرد`,
    subtitle: `از شهر ${sender.city || 'ایران'} · تاریخ: ${datesLine} · تعداد نفرات: ${toPersianDigits(request.guest_count || 1)} نفر`,
    bodyHtml: `
      <div style="background:#FAF7F4;border:1px solid #EADFD5;border-radius:12px;padding:12px 14px;margin-bottom:14px;">
        <div style="font-weight:bold;color:#1F2937;margin-bottom:4px;">پیام ${escapeHtml(senderName)}:</div>
        <div style="color:#4B5563;">«${escapeHtml(snippet || 'بدون متن')}»</div>
      </div>
      ${
        unverifiedHint
          ? `<div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:12px 14px;color:#92400E;font-size:12px;">
               ${escapeHtml(unverifiedHint)}
             </div>`
          : ''
      }
    `,
    ctaUrl: `${siteUrl}/requests`,
    ctaLabel: 'مشاهده و پاسخ به درخواست',
    secondaryUrl: !isReceiverVerified ? `${siteUrl}/profile` : undefined,
    secondaryLabel: !isReceiverVerified ? 'تکمیل احراز هویت' : undefined,
  });

  const text = [
    subject,
    `فرستنده: ${senderName} (${sender.city || 'ایران'})`,
    `تاریخ: ${datesLine} | تعداد نفرات: ${toPersianDigits(request.guest_count || 1)} نفر`,
    snippet ? `پیام: ${snippet}` : '',
    unverifiedHint,
    `مشاهده درخواست: ${siteUrl}/requests`,
  ]
    .filter(Boolean)
    .join('\n');

  const telegramHtml = [
    `<b>📩 ${escapeHtml(actionLabel)} در هم‌بام</b>`,
    `از طرف: <b>${escapeHtml(senderName)}</b> (${escapeHtml(sender.city || 'ایران')})`,
    `📅 بازه: ${escapeHtml(datesLine)} · 👥 ${toPersianDigits(request.guest_count || 1)} نفر`,
    snippet ? `💬 «${escapeHtml(snippet)}»` : '',
    unverifiedHint ? `\n⚠️ <i>${escapeHtml(unverifiedHint)}</i>` : '',
    `\n🔗 <a href="${escapeHtml(`${siteUrl}/requests`)}">مشاهده و پاسخ در هم‌بام</a>`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text, telegramHtml };
}

export function buildRequestStatusChangedMessages(params: {
  receiverName: string;
  request: Pick<
    HostingRequest,
    'status' | 'request_type' | 'start_date' | 'end_date' | 'host_response_note'
  >;
}) {
  const { receiverName, request } = params;
  const siteUrl = getSiteUrl();
  const isAccepted = request.status === 'accepted';
  const isInvitation = request.request_type === 'host_invitation';
  const datesLine = `${toPersianDigits(request.start_date || '—')} تا ${toPersianDigits(request.end_date || '—')}`;
  const cleanActorName = receiverName || 'کاربر مقابل';

  const declineReason = !isAccepted ? extractDeclineReason(request.host_response_note).reason : '';
  const responseNote =
    request.host_response_note && !request.host_response_note.trim().startsWith('{')
      ? request.host_response_note.trim()
      : !isAccepted
      ? extractDeclineReason(request.host_response_note).note || ''
      : '';

  const subject = isAccepted
    ? `${isInvitation ? 'دعوت میزبانی' : 'درخواست اقامت'} شما توسط ${cleanActorName} پذیرفته شد!`
    : `پاسخ ${cleanActorName} به ${isInvitation ? 'دعوت میزبانی' : 'درخواست اقامت'} شما`;

  const html = wrapUserRtlEmailHtml({
    badge: isAccepted ? 'پذیرفته‌شد' : 'پاسخ درخواست',
    badgeColor: isAccepted ? '#1E5647' : '#B91C1C',
    title: isAccepted
      ? `${cleanActorName} درخواست شما را تأیید کرد`
      : `${cleanActorName} امکان پذیرش این درخواست را نداشت`,
    subtitle: `بازه اقامت: ${datesLine}`,
    bodyHtml: isAccepted
      ? `<p style="margin:0;">شماره تماس مستقیم و جزئیات هماهنگی اکنون در بخش «صندوق درخواست‌ها» برای شما بازگشایی شده است.</p>`
      : `<div style="background:#FFF1F2;border:1px solid #FECDD3;border-radius:12px;padding:12px 14px;color:#881337;">
           <div><b>علت اعلام‌شده:</b> ${escapeHtml(declineReason || 'عدم امکان در این تاریخ')}</div>
           ${responseNote ? `<div style="margin-top:6px;"><b>یادداشت:</b> «${escapeHtml(responseNote)}»</div>` : ''}
         </div>`,
    ctaUrl: `${siteUrl}/requests`,
    ctaLabel: isAccepted ? 'مشاهده شماره تماس و هماهنگی' : 'مشاهده در صندوق درخواست‌ها',
    secondaryUrl: !isAccepted ? `${siteUrl}/explore` : undefined,
    secondaryLabel: !isAccepted ? 'کاوش سایر میزبانان' : undefined,
  });

  const text = [
    subject,
    `بازه اقامت: ${datesLine}`,
    isAccepted
      ? 'شماره تماس و نشانی در صندوق درخواست‌ها بازگشایی شده است.'
      : `علت: ${declineReason || 'عدم امکان در این تاریخ'}`,
    `صندوق درخواست‌ها: ${siteUrl}/requests`,
  ].join('\n');

  const telegramHtml = [
    isAccepted
      ? `<b>✅ درخواست شما پذیرفته شد!</b>`
      : `<b>❌ پاسخ به درخواست شما در هم‌بام</b>`,
    `از طرف: <b>${escapeHtml(cleanActorName)}</b>`,
    `📅 بازه: ${escapeHtml(datesLine)}`,
    isAccepted
      ? 'شماره تماس و نشانی در صندوق درخواست‌ها برای شما باز شده است.'
      : `علت: ${escapeHtml(declineReason || 'عدم امکان در این تاریخ')}`,
    `\n🔗 <a href="${escapeHtml(`${siteUrl}/requests`)}">باز کردن صندوق درخواست‌ها</a>`,
  ].join('\n');

  return { subject, html, text, telegramHtml };
}

export function buildVerificationDecisionMessages(params: {
  user: Pick<UserProfile, 'full_name' | 'rejection_reason'>;
  decision: 'approved' | 'rejected';
  reason?: string;
}) {
  const { user, decision, reason } = params;
  const siteUrl = getSiteUrl();
  const isApproved = decision === 'approved';
  const name = user.full_name || 'کاربر گرامی';
  const effectiveReason =
    reason || user.rejection_reason || 'عدم وضوح کافی در تصویر کارت ملی یا سلفی';

  const subject = isApproved
    ? 'احراز هویت شما در هم‌بام تأیید شد'
    : 'نیاز به ارسال مجدد مدارک احراز هویت در هم‌بام';

  const html = wrapUserRtlEmailHtml({
    badge: isApproved ? 'هویت تأیید شد' : 'نیاز به اصلاح مدرک',
    badgeColor: isApproved ? '#1E5647' : '#B91C1C',
    title: isApproved
      ? `${name} عزیز، حساب شما در هم‌بام تأیید شد!`
      : `${name} عزیز، مدارک هویتی شما نیاز به بررسی مجدد دارد`,
    subtitle: `تاریخ بررسی: ${formatIranDateTime()}`,
    bodyHtml: isApproved
      ? `<p style="margin:0;">اکنون نشان «هویت تأییدشده» روی پروفایل شما فعال است و می‌توانید درخواست اقامت بفرستید یا درخواست‌های دریافتی را تأیید و رد کنید.</p>`
      : `<div style="background:#FFF1F2;border:1px solid #FECDD3;border-radius:12px;padding:12px 14px;color:#881337;">
           <div><b>علت عدم تأیید:</b> ${escapeHtml(effectiveReason)}</div>
           <div style="margin-top:6px;">لطفاً از صفحه پروفایل تصاویر واضح‌تری بارگذاری کنید.</div>
         </div>`,
    ctaUrl: isApproved ? `${siteUrl}/requests` : `${siteUrl}/profile`,
    ctaLabel: isApproved ? 'مشاهده درخواست‌ها و شروع سفر' : 'بارگذاری مجدد مدارک در پروفایل',
  });

  const text = [
    subject,
    isApproved
      ? 'اکنون می‌توانید درخواست اقامت بفرستید و درخواست‌های دریافتی را مدیریت کنید.'
      : `علت: ${effectiveReason}`,
    `لینک: ${isApproved ? `${siteUrl}/requests` : `${siteUrl}/profile`}`,
  ].join('\n');

  const telegramHtml = [
    isApproved
      ? `<b>🛡️ تبریک! احراز هویت شما در هم‌بام تأیید شد</b>`
      : `<b>⚠️ نتیجه بررسی احراز هویت در هم‌بام</b>`,
    isApproved
      ? `${escapeHtml(name)} عزیز، اکنون می‌توانید درخواست بفرستید یا درخواست‌های دریافتی را تأیید و رد کنید.`
      : `مدارک هویتی شما تأیید نشد.\nعلت: ${escapeHtml(effectiveReason)}\nلطفاً از صفحه پروفایل دوباره ارسال کنید.`,
    `\n🔗 <a href="${escapeHtml(isApproved ? `${siteUrl}/requests` : `${siteUrl}/profile`)}">${
      isApproved ? 'مشاهده درخواست‌ها' : 'ورود به پروفایل'
    }</a>`,
  ].join('\n');

  return { subject, html, text, telegramHtml };
}

export async function notifyUserNewRequest(params: {
  sender: UserProfile;
  receiver: UserProfile;
  request: HostingRequest;
}): Promise<UserNotificationResult> {
  const { subject, html, text, telegramHtml } = buildNewRequestMessages(params);
  const [emailRes, telegramRes] = await Promise.all([
    sendUserEmail({ to: params.receiver.email, subject, html, text }),
    sendTelegramMessage(params.receiver.telegram_chat_id, telegramHtml),
  ]);
  return { email: emailRes, telegram: telegramRes };
}

export async function notifyUserRequestStatusChanged(params: {
  sender: UserProfile;
  receiverName: string;
  request: HostingRequest;
}): Promise<UserNotificationResult> {
  const { subject, html, text, telegramHtml } = buildRequestStatusChangedMessages(params);
  const [emailRes, telegramRes] = await Promise.all([
    sendUserEmail({ to: params.sender.email, subject, html, text }),
    sendTelegramMessage(params.sender.telegram_chat_id, telegramHtml),
  ]);
  return { email: emailRes, telegram: telegramRes };
}

export async function notifyUserVerificationDecision(params: {
  user: UserProfile;
  decision: 'approved' | 'rejected';
  reason?: string;
}): Promise<UserNotificationResult> {
  const { subject, html, text, telegramHtml } = buildVerificationDecisionMessages(params);
  const [emailRes, telegramRes] = await Promise.all([
    sendUserEmail({ to: params.user.email, subject, html, text }),
    sendTelegramMessage(params.user.telegram_chat_id, telegramHtml),
  ]);
  return { email: emailRes, telegram: telegramRes };
}
