import nodemailer from 'nodemailer';
import { getSiteUrl, SITE_BRAND } from '@/lib/seo';
import { UserProfile } from '@/types/database';

export interface EmailAttachmentInput {
  filename: string;
  content: Buffer;
  base64: string;
  contentType: string;
}

export interface AdminEmailSendResult {
  sent: boolean;
  skipped?: boolean;
  provider?: 'resend' | 'smtp';
  error?: string;
}

export interface ProfileFieldDiff {
  field: string;
  label: string;
  before: string;
  after: string;
}

const ROLE_LABELS: Record<string, string> = {
  traveler: 'مسافر',
  host: 'میزبان',
  both: 'هم مسافر و هم میزبان',
};

const HOSTING_STATUS_LABELS: Record<string, string> = {
  ready_for_hosting: 'آماده میزبانی',
  not_hosting: 'فعلاً امکان میزبانی ندارم',
  traveling: 'در حال سفر',
};

const GUEST_PREFERENCE_LABELS: Record<string, string> = {
  females_only: 'فقط خانم‌ها',
  males_only: 'فقط آقایان',
  couples_families: 'زوج‌ها و خانواده‌ها',
  any: 'فرقی نمی‌کند (همه)',
};

const SLEEPING_LABELS: Record<string, string> = {
  private_with_bed: 'اتاق اختصاصی با تخت',
  private_without_bed: 'اتاق اختصاصی بدون تخت',
  shared_space: 'فضای مشترک (کاناپه / پذیرایی)',
};

const VERIFICATION_STATUS_LABELS: Record<string, string> = {
  unverified: 'تایید نشده',
  pending: 'در انتظار بررسی',
  approved: 'تایید شده',
  rejected: 'رد شده',
};

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB per file

export function getAdminNotificationEmail(): string {
  return process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || SITE_BRAND.email;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatIranDateTime(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function parseDataUrlAttachment(
  dataUrl: string | undefined,
  baseFilename: string
): EmailAttachmentInput | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;

  const contentType = match[1].toLowerCase();
  const cleanBase64 = match[2].replace(/\s+/g, '');

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const ext = extMap[contentType] || 'jpg';
  const buffer = Buffer.from(cleanBase64, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
    return null;
  }

  return {
    filename: `${baseFilename}.${ext}`,
    content: buffer,
    base64: cleanBase64,
    contentType,
  };
}

function formatScalarValue(value: unknown, field?: string): string {
  if (value === undefined || value === null || value === '') return '—';

  if (field === 'role' && typeof value === 'string') {
    return ROLE_LABELS[value] || value;
  }
  if (field === 'hosting_status' && typeof value === 'string') {
    return HOSTING_STATUS_LABELS[value] || value;
  }
  if (field === 'guest_preference' && typeof value === 'string') {
    return GUEST_PREFERENCE_LABELS[value] || value;
  }
  if (field === 'sleeping_arrangement' && typeof value === 'string') {
    return SLEEPING_LABELS[value] || value;
  }
  if (field === 'verification_status' && typeof value === 'string') {
    return VERIFICATION_STATUS_LABELS[value] || value;
  }
  if (field === 'is_paused') {
    return value ? 'غیرفعال موقت' : 'فعال';
  }
  if (field === 'avatar_url') {
    if (typeof value === 'string' && value.startsWith('data:')) {
      return 'تصویر بارگذاری‌شده';
    }
    return typeof value === 'string' ? value : '—';
  }
  if (field === 'home_photos') {
    const count = Array.isArray(value) ? value.length : 0;
    return count > 0 ? `${count} تصویر` : 'بدون تصویر';
  }

  if (typeof value === 'boolean') {
    return value ? 'بله' : 'خیر';
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join('، ') : '—';
  }
  return String(value);
}

const TRACKED_UPDATE_FIELDS: Array<{ key: keyof UserProfile; label: string }> = [
  { key: 'full_name', label: 'نام و نام خانوادگی' },
  { key: 'username', label: 'نام کاربری' },
  { key: 'phone', label: 'شماره تماس' },
  { key: 'email', label: 'ایمیل' },
  { key: 'instagram', label: 'اینستاگرام' },
  { key: 'city', label: 'شهر' },
  { key: 'province', label: 'استان' },
  { key: 'age', label: 'سن' },
  { key: 'job_education', label: 'شغل / تحصیلات' },
  { key: 'avatar_url', label: 'عکس پروفایل' },
  { key: 'role', label: 'نقش در هم‌بام' },
  { key: 'hosting_status', label: 'وضعیت میزبانی' },
  { key: 'max_guests', label: 'حداکثر ظرفیت مهمان' },
  { key: 'guest_preference', label: 'ترجیح مهمان' },
  { key: 'sleeping_arrangement', label: 'وضعیت خواب' },
  { key: 'neighborhood_name', label: 'محله' },
  { key: 'home_description', label: 'توضیحات خانه' },
  { key: 'amenities', label: 'امکانات خانه' },
  { key: 'home_photos', label: 'تصاویر خانه' },
  { key: 'house_rules', label: 'قوانین خانه' },
  { key: 'target_destination', label: 'مقصد سفر بعدی' },
  { key: 'target_travel_dates', label: 'تاریخ سفر بعدی' },
  { key: 'target_guests_count', label: 'تعداد همراهان سفر' },
  { key: 'bio_headline', label: 'تیتر معرفی' },
  { key: 'about_me', label: 'درباره من' },
  { key: 'interests', label: 'علاقه‌مندی‌ها' },
  { key: 'languages', label: 'زبان‌ها' },
  { key: 'favorite_destinations', label: 'مقصدهای مورد علاقه' },
  { key: 'is_paused', label: 'وضعیت حساب' },
];

function serializeComparable(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (Array.isArray(value)) return JSON.stringify(value);
  return String(value);
}

export function computeUserProfileDiffs(
  before: UserProfile | null,
  after: UserProfile,
  rawUpdates: Record<string, unknown>
): ProfileFieldDiff[] {
  const diffs: ProfileFieldDiff[] = [];

  for (const { key, label } of TRACKED_UPDATE_FIELDS) {
    const hasUpdateKey = Object.prototype.hasOwnProperty.call(rawUpdates, key);

    if (before) {
      const prevVal = before[key];
      const nextVal = after[key];
      if (serializeComparable(prevVal) === serializeComparable(nextVal)) {
        continue;
      }

      if (key === 'avatar_url') {
        diffs.push({
          field: key,
          label,
          before: prevVal ? 'تصویر قبلی' : 'نداشت',
          after: nextVal ? 'تصویر جدید بارگذاری شد' : 'حذف شد',
        });
      } else {
        diffs.push({
          field: key,
          label,
          before: formatScalarValue(prevVal, key),
          after: formatScalarValue(nextVal, key),
        });
      }
    } else if (hasUpdateKey) {
      diffs.push({
        field: key,
        label,
        before: 'نامشخص',
        after: formatScalarValue(rawUpdates[key], key),
      });
    }
  }

  return diffs;
}

function wrapRtlEmailHtml(params: {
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
  <div style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #EADFD5;border-radius:20px;overflow:hidden;">
    <div style="background:#FBF7F2;padding:20px 24px;border-bottom:1px solid #EADFD5;">
      <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:${badgeColor};color:#FFFFFF;font-size:12px;font-weight:bold;">
        ${escapeHtml(badge)}
      </span>
      <h1 style="margin:12px 0 6px;font-size:19px;line-height:1.5;color:#111827;">
        ${escapeHtml(title)}
      </h1>
      <p style="margin:0;font-size:13px;color:#6B7280;line-height:1.6;">
        ${escapeHtml(subtitle)}
      </p>
    </div>

    <div style="padding:22px 24px;">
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

    <div style="background:#FAF7F4;padding:14px 24px;border-top:1px solid #EADFD5;font-size:11px;color:#9CA3AF;">
      این ایمیل به‌صورت خودکار از سامانه اطلاع‌رسانی مدیریت ${escapeHtml(SITE_BRAND.name)} ارسال شده است.
    </div>
  </div>
</body>
</html>`;
}

function renderKeyValueRows(rows: Array<[string, string]>): string {
  const validRows = rows.filter(([, val]) => val && val !== '—');
  return `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;">
    ${validRows
      .map(
        ([label, value]) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #F3EAE2;color:#6B7280;width:36%;font-weight:bold;vertical-align:top;">
          ${escapeHtml(label)}
        </td>
        <td style="padding:8px 10px;border-bottom:1px solid #F3EAE2;color:#111827;vertical-align:top;word-break:break-word;">
          ${escapeHtml(value)}
        </td>
      </tr>`
      )
      .join('')}
  </table>`;
}

export async function sendAdminEmail(params: {
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachmentInput[];
}): Promise<AdminEmailSendResult> {
  if (process.env.NODE_ENV === 'test') {
    return { sent: false, skipped: true };
  }

  const toEmail = getAdminNotificationEmail();
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpPass =
    process.env.SMTP_APP_PASSWORD?.trim() ||
    process.env.GMAIL_APP_PASSWORD?.trim() ||
    process.env.SMTP_PASS?.trim();

  if (resendApiKey) {
    try {
      const from = process.env.RESEND_FROM_EMAIL?.trim() || 'Hambam <onboarding@resend.dev>';
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [toEmail],
          subject: params.subject,
          html: params.html,
          text: params.text,
          ...(params.attachments && params.attachments.length > 0
            ? {
                attachments: params.attachments.map((att) => ({
                  filename: att.filename,
                  content: att.base64,
                })),
              }
            : {}),
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (response.ok) {
        console.info('[admin-email] Admin email sent via Resend to', toEmail);
        return { sent: true, provider: 'resend' };
      }

      const errText = await response.text().catch(() => '');
      console.error('[admin-email] Resend API error:', response.status, errText);
      if (!smtpPass) {
        return { sent: false, provider: 'resend', error: `Resend HTTP ${response.status}` };
      }
    } catch (err: unknown) {
      console.error('[admin-email] Resend request failed:', err);
      if (!smtpPass) {
        return {
          sent: false,
          provider: 'resend',
          error: err instanceof Error ? err.message : 'Resend error',
        };
      }
    }
  }

  if (smtpPass) {
    try {
      const smtpUser =
        process.env.SMTP_USER?.trim() || process.env.GMAIL_USER?.trim() || toEmail;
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
        ...(params.attachments && params.attachments.length > 0
          ? {
              attachments: params.attachments.map((att) => ({
                filename: att.filename,
                content: att.content,
                contentType: att.contentType,
              })),
            }
          : {}),
      });

      console.info('[admin-email] Admin email sent via SMTP from', smtpUser, 'to', toEmail);
      return { sent: true, provider: 'smtp' };
    } catch (err: unknown) {
      console.error('[admin-email] SMTP send failed:', err);
      return {
        sent: false,
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP error',
      };
    }
  }

  console.info(
    '[admin-email] Email notification skipped: set SMTP_APP_PASSWORD or RESEND_API_KEY in env.'
  );
  return { sent: false, skipped: true };
}

export async function notifyAdminNewUser(user: UserProfile): Promise<AdminEmailSendResult> {
  const siteUrl = getSiteUrl();
  const displayName = user.full_name || user.username || 'کاربر جدید';
  const timestamp = formatIranDateTime();

  const rows: Array<[string, string]> = [
    ['نام و نام خانوادگی', user.full_name || '—'],
    ['نام کاربری', user.username ? `@${user.username}` : '—'],
    ['شماره تماس', user.phone || '—'],
    ['ایمیل', user.email || '—'],
    ['اینستاگرام', user.instagram || '—'],
    ['شهر / استان', [user.city, user.province].filter(Boolean).join('، ') || '—'],
    ['سن', user.age ? `${user.age} سال` : '—'],
    ['شغل / تحصیلات', user.job_education || '—'],
    ['نقش در هم‌بام', formatScalarValue(user.role, 'role')],
    ['وضعیت میزبانی', formatScalarValue(user.hosting_status, 'hosting_status')],
    ['ظرفیت مهمان', user.max_guests ? `${user.max_guests} نفر` : '—'],
    ['ترجیح مهمان', formatScalarValue(user.guest_preference, 'guest_preference')],
    ['محله', user.neighborhood_name || '—'],
    ['توضیحات خانه', user.home_description || '—'],
    ['تیتر معرفی', user.bio_headline || '—'],
    ['درباره کاربر', user.about_me || '—'],
    ['زبان‌ها', formatScalarValue(user.languages)],
    ['علاقه‌مندی‌ها', formatScalarValue(user.interests)],
    ['زمان ثبت‌نام', timestamp],
  ];

  const html = wrapRtlEmailHtml({
    badge: 'ثبت‌نام جدید',
    badgeColor: '#1E5647',
    title: `کاربر جدید ثبت‌نام کرد: ${displayName}`,
    subtitle: `یک عضو تازه در تاریخ ${timestamp} حساب خود را در هم‌بام ایجاد کرد.`,
    bodyHtml: renderKeyValueRows(rows),
    ctaUrl: `${siteUrl}/admin`,
    ctaLabel: 'مشاهده در پنل ادمین',
    secondaryUrl: `${siteUrl}/members/${user.id}`,
    secondaryLabel: 'صفحه پروفایل کاربر',
  });

  const text = [
    `ثبت‌نام کاربر جدید در هم‌بام: ${displayName}`,
    ...rows.filter(([, v]) => v && v !== '—').map(([k, v]) => `- ${k}: ${v}`),
    `پنل ادمین: ${siteUrl}/admin`,
    `پروفایل کاربر: ${siteUrl}/members/${user.id}`,
  ].join('\n');

  return sendAdminEmail({
    subject: `ثبت‌نام کاربر جدید در هم‌بام: ${displayName}`,
    html,
    text,
  });
}

export async function notifyAdminUserUpdated(
  before: UserProfile | null,
  after: UserProfile,
  rawUpdates: Record<string, unknown>
): Promise<AdminEmailSendResult> {
  const diffs = computeUserProfileDiffs(before, after, rawUpdates);
  if (diffs.length === 0) {
    return { sent: false, skipped: true };
  }

  const siteUrl = getSiteUrl();
  const displayName = after.full_name || after.username || after.id;
  const timestamp = formatIranDateTime();

  const summaryHtml = renderKeyValueRows([
    ['نام کاربر', displayName],
    ['نام کاربری', after.username ? `@${after.username}` : '—'],
    ['شماره تماس', after.phone || '—'],
    ['شهر', after.city || '—'],
    ['زمان ویرایش', timestamp],
  ]);

  const diffTableHtml = `
    <h2 style="margin:20px 0 10px;font-size:15px;color:#111827;">تغییرات اعمال‌شده:</h2>
    <table role="presentation" style="width:100%;border-collapse:collapse;font-size:12px;border:1px solid #EADFD5;">
      <thead>
        <tr style="background:#FAF7F4;">
          <th style="padding:9px 10px;text-align:right;border-bottom:1px solid #EADFD5;color:#4B5563;">فیلد</th>
          <th style="padding:9px 10px;text-align:right;border-bottom:1px solid #EADFD5;color:#991B1B;">مقدار قبلی</th>
          <th style="padding:9px 10px;text-align:right;border-bottom:1px solid #EADFD5;color:#065F46;">مقدار جدید</th>
        </tr>
      </thead>
      <tbody>
        ${diffs
          .map(
            (d) => `
          <tr>
            <td style="padding:8px 10px;border-bottom:1px solid #F3EAE2;font-weight:bold;color:#1F2937;">
              ${escapeHtml(d.label)}
            </td>
            <td style="padding:8px 10px;border-bottom:1px solid #F3EAE2;color:#6B7280;word-break:break-word;">
              ${escapeHtml(d.before)}
            </td>
            <td style="padding:8px 10px;border-bottom:1px solid #F3EAE2;color:#111827;font-weight:bold;word-break:break-word;">
              ${escapeHtml(d.after)}
            </td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;

  const html = wrapRtlEmailHtml({
    badge: 'ویرایش پروفایل',
    badgeColor: '#C25E38',
    title: `اطلاعات کاربر ویرایش شد: ${displayName}`,
    subtitle: `${diffs.length} مورد در پروفایل این کاربر به‌روزرسانی شد.`,
    bodyHtml: `${summaryHtml}${diffTableHtml}`,
    ctaUrl: `${siteUrl}/members/${after.id}`,
    ctaLabel: 'مشاهده پروفایل کاربر',
    secondaryUrl: `${siteUrl}/admin`,
    secondaryLabel: 'ورود به پنل ادمین',
  });

  const text = [
    `ویرایش پروفایل کاربر: ${displayName} (${timestamp})`,
    `شماره تماس: ${after.phone || '—'} | شهر: ${after.city || '—'}`,
    '',
    'تغییرات:',
    ...diffs.map((d) => `- ${d.label}: ${d.before}  -->  ${d.after}`),
    '',
    `پروفایل کاربر: ${siteUrl}/members/${after.id}`,
  ].join('\n');

  return sendAdminEmail({
    subject: `ویرایش اطلاعات کاربر در هم‌بام: ${displayName}`,
    html,
    text,
  });
}

export async function notifyAdminVerificationSubmitted(
  user: UserProfile,
  docs?: { nationalCardUrl?: string; selfieWithCardUrl?: string }
): Promise<AdminEmailSendResult> {
  const siteUrl = getSiteUrl();
  const displayName = user.full_name || user.username || user.id;
  const timestamp = formatIranDateTime();

  const nationalCardSrc = docs?.nationalCardUrl || user.verification_docs?.national_card_url;
  const selfieSrc = docs?.selfieWithCardUrl || user.verification_docs?.selfie_with_card_url;

  const attachments: EmailAttachmentInput[] = [];
  const cardAtt = parseDataUrlAttachment(nationalCardSrc, 'national-card');
  if (cardAtt) attachments.push(cardAtt);
  const selfieAtt = parseDataUrlAttachment(selfieSrc, 'selfie-with-card');
  if (selfieAtt) attachments.push(selfieAtt);

  const rows: Array<[string, string]> = [
    ['نام و نام خانوادگی', user.full_name || '—'],
    ['نام کاربری', user.username ? `@${user.username}` : '—'],
    ['شماره تماس', user.phone || '—'],
    ['اینستاگرام', user.instagram || '—'],
    ['شهر', user.city || '—'],
    ['تاریخ شمسی ثبت در پروفایل', user.verification_docs?.submitted_at || '—'],
    ['تصویر کارت ملی', nationalCardSrc ? (cardAtt ? 'ارسال و پیوست ایمیل شد' : 'ارسال شد (مشاهده در پنل)') : 'نامشخص'],
    ['سلفی با کارت ملی', selfieSrc ? (selfieAtt ? 'ارسال و پیوست ایمیل شد' : 'ارسال شد (مشاهده در پنل)') : 'نامشخص'],
    ['زمان ارسال', timestamp],
  ];

  const html = wrapRtlEmailHtml({
    badge: 'احراز هویت جدید',
    badgeColor: '#B45309',
    title: `مدارک احراز هویت ارسال شد: ${displayName}`,
    subtitle: 'کاربر تصاویر کارت ملی و سلفی خود را برای تایید هویت بارگذاری کرد.',
    bodyHtml:
      renderKeyValueRows(rows) +
      (attachments.length > 0
        ? `<p style="margin:16px 0 0;font-size:12px;color:#065F46;background:#ECFDF5;padding:10px 12px;border-radius:10px;border:1px solid #A7F3D0;">
             تصاویر مدارک به همین ایمیل پیوست شده است. برای تایید یا رد درخواست وارد پنل ادمین شوید.
           </p>`
        : ''),
    ctaUrl: `${siteUrl}/admin`,
    ctaLabel: 'بررسی و تایید در پنل ادمین',
    secondaryUrl: `${siteUrl}/members/${user.id}`,
    secondaryLabel: 'صفحه پروفایل کاربر',
  });

  const text = [
    `ارسال مدارک احراز هویت جدید: ${displayName}`,
    ...rows.filter(([, v]) => v && v !== '—').map(([k, v]) => `- ${k}: ${v}`),
    `پنل ادمین: ${siteUrl}/admin`,
  ].join('\n');

  return sendAdminEmail({
    subject: `درخواست احراز هویت جدید در هم‌بام: ${displayName}`,
    html,
    text,
    attachments,
  });
}
