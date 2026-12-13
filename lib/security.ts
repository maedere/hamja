import crypto from 'crypto';
import { HostingRequest, UserProfile } from '@/types/database';

export const USER_SESSION_COOKIE = 'hamja_session';
export const ADMIN_SESSION_COOKIE = 'hamja_admin_session';

const USER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const DEFAULT_ADMIN_USERNAME = 'admin';
const DEFAULT_ADMIN_PASSWORD = 'hamja_admin_1405';

// ==========================================
// Digit & Phone Normalization / Validation
// ==========================================

export function toEnglishDigitsServer(input?: string | null): string {
  if (!input) return '';
  return String(input)
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function normalizeIranianPhone(raw?: string | null): string {
  if (!raw) return '';
  let clean = toEnglishDigitsServer(raw).replace(/[^0-9+]/g, '');
  if (clean.startsWith('+98')) {
    clean = '0' + clean.slice(3);
  } else if (clean.startsWith('0098')) {
    clean = '0' + clean.slice(4);
  } else if (clean.startsWith('98') && clean.length === 12) {
    clean = '0' + clean.slice(2);
  } else if (clean.startsWith('9') && clean.length === 10) {
    clean = '0' + clean;
  }
  return clean.replace(/\D/g, '');
}

const OBVIOUS_FAKE_PHONES = new Set([
  '09123456789',
  '09987654321',
  '09012345678',
]);

export function validateIranianMobile(raw?: string | null): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeIranianPhone(raw);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'وارد کردن شماره موبایل معتبر الزامی است.',
    };
  }
  if (!/^09\d{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (مانند 09123456789).',
    };
  }
  if (/^09(\d)\1{8}$/.test(normalized) || OBVIOUS_FAKE_PHONES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'لطفاً شماره موبایل واقعی خود را وارد کنید (شماره‌های آزمایشی یا تکراری مجاز نیستند).',
    };
  }
  return { valid: true, normalized };
}

export function normalizeEmail(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function validateOptionalEmail(raw?: string | null): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeEmail(raw);
  if (!normalized) {
    return { valid: true, normalized: '' };
  }
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'فرمت ایمیل وارد شده معتبر نیست (مثال: name@gmail.com).',
    };
  }
  return { valid: true, normalized };
}

// ==========================================
// Password Hashing (scrypt + Legacy Migration)
// ==========================================

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function timingSafeStringCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyPassword(
  plain: string,
  stored?: string | null
): { valid: boolean; needsRehash: boolean } {
  if (!plain || !stored) {
    return { valid: false, needsRehash: false };
  }

  if (stored.startsWith('scrypt:')) {
    const parts = stored.split(':');
    if (parts.length !== 3) {
      return { valid: false, needsRehash: false };
    }
    const [, salt, storedHex] = parts;
    if (!salt || !storedHex) {
      return { valid: false, needsRehash: false };
    }
    try {
      const storedBuf = Buffer.from(storedHex, 'hex');
      const derivedBuf = crypto.scryptSync(plain, salt, storedBuf.length);
      if (storedBuf.length !== derivedBuf.length) {
        return { valid: false, needsRehash: false };
      }
      const valid = crypto.timingSafeEqual(storedBuf, derivedBuf);
      return { valid, needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy plain-text password: verify safely and signal caller to upgrade to scrypt
  const valid = timingSafeStringCompare(plain, stored);
  return { valid, needsRehash: valid };
}

// ==========================================
// Signed Session Cookies (HMAC-SHA256)
// ==========================================

interface SessionPayload {
  role: 'user' | 'admin';
  uid?: string;
  sub?: string;
  exp: number;
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  const serverEntropy =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PASSWORD ||
    process.env.RESEND_API_KEY ||
    process.env.SMTP_APP_PASSWORD ||
    'hamja-local-dev-secret-fallback';
  return crypto
    .createHash('sha256')
    .update(`hamja-session-key-v1:${serverEntropy}`)
    .digest('hex');
}

function signPayload(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token?: string | null): SessionPayload | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieFromRequest(req: Request, name: string): string | null {
  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) return null;

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      const rawVal = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

export function createUserSessionToken(uid: string): string {
  return signPayload({
    role: 'user',
    uid,
    exp: Date.now() + USER_SESSION_TTL_MS,
  });
}

export function createAdminSessionToken(sub: string): string {
  return signPayload({
    role: 'admin',
    sub,
    exp: Date.now() + ADMIN_SESSION_TTL_MS,
  });
}

export function getUserSession(req: Request): { uid: string; role: 'user' } | null {
  const token = parseCookieFromRequest(req, USER_SESSION_COOKIE);
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'user' || !payload.uid) {
    return null;
  }
  return { uid: payload.uid, role: 'user' };
}

export function getAdminSession(req: Request): { sub: string; role: 'admin' } | null {
  const token = parseCookieFromRequest(req, ADMIN_SESSION_COOKIE);
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin' || !payload.sub) {
    return null;
  }
  return { sub: payload.sub, role: 'admin' };
}

export function buildCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: maxAgeSeconds,
  };
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedUser = (process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME).trim();
  const expectedPass = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  const cleanUser = (username || '').trim();
  if (!cleanUser || !password) return false;
  return (
    timingSafeStringCompare(cleanUser, expectedUser) &&
    timingSafeStringCompare(password, expectedPass)
  );
}

// ==========================================
// Response Sanitization (Data Minimization)
// ==========================================

export function sanitizeUserForPublic(user: UserProfile): UserProfile {
  const copy: Partial<UserProfile> = { ...user };
  delete copy.password;
  delete copy.phone;
  delete copy.email;
  delete copy.telegram_chat_id;
  delete copy.telegram_username;
  delete copy.telegram_linked_at;
  delete copy.verification_docs;
  delete copy.rejection_reason;
  return copy as UserProfile;
}

export function sanitizeUserForSelfOrAdmin(user: UserProfile): UserProfile {
  const copy: Partial<UserProfile> = { ...user };
  delete copy.password;
  return copy as UserProfile;
}

export function sanitizeRequestForParticipant(req: HostingRequest): HostingRequest {
  if (req.status === 'accepted' || req.status === 'completed') {
    return req;
  }
  const copy: HostingRequest = { ...req };
  delete copy.exact_address_unlocked;
  return copy;
}

export function sanitizeRequestForPublic(req: HostingRequest): HostingRequest {
  let safeNote: string | undefined = undefined;
  if (req.host_response_note) {
    try {
      const parsed = JSON.parse(req.host_response_note);
      if (parsed && parsed.type === 'completed_reviews') {
        safeNote = JSON.stringify({
          type: 'completed_reviews',
          guest_review: parsed.guest_review,
          host_review: parsed.host_review,
        });
      }
    } catch {
      safeNote = undefined;
    }
  }

  return {
    id: req.id,
    sender_id: req.sender_id,
    sender_name: req.sender_name,
    sender_avatar: req.sender_avatar,
    sender_city: req.sender_city,
    receiver_id: req.receiver_id,
    receiver_name: req.receiver_name,
    receiver_avatar: req.receiver_avatar,
    receiver_city: req.receiver_city,
    listing_id: req.listing_id,
    start_date: req.start_date,
    end_date: req.end_date,
    guest_count: req.guest_count,
    message: '',
    status: req.status,
    request_type: req.request_type,
    host_response_note: safeNote,
    created_at: req.created_at,
  };
}
