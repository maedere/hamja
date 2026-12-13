import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  USER_SESSION_COOKIE,
  createUserSessionToken,
  sanitizeUserForPublic,
  sanitizeUserForSelfOrAdmin,
  hashPassword,
  normalizeIranianPhone,
} from '@/lib/security';
import { resetRateLimits } from '@/lib/rate-limit';
import { UserProfile, HostingRequest } from '@/types/database';

let mockUsers: UserProfile[] = [];
let mockRequests: HostingRequest[] = [];

vi.mock('@/lib/admin-email', async () => {
  const actual = await vi.importActual<typeof import('@/lib/admin-email')>('@/lib/admin-email');
  return {
    ...actual,
    notifyAdminNewUser: vi.fn(async () => {}),
    notifyAdminUserUpdated: vi.fn(async () => {}),
    notifyAdminVerificationSubmitted: vi.fn(async () => {}),
  };
});

vi.mock('@/lib/db', () => ({
  getAllUsers: vi.fn(async () => mockUsers),
  getUserById: vi.fn(async (id: string) => mockUsers.find((u) => u.id === id) || null),
  getUserByUsername: vi.fn(async (identifier: string) => {
    const clean = identifier.trim().toLowerCase();
    const norm = normalizeIranianPhone(clean);
    return (
      mockUsers.find(
        (u) =>
          u.username?.toLowerCase() === clean ||
          (u.phone && (u.phone === clean || (norm && normalizeIranianPhone(u.phone) === norm)))
      ) || null
    );
  }),
  getUserByPhone: vi.fn(async (phone: string) => {
    const norm = normalizeIranianPhone(phone);
    return mockUsers.find((u) => u.phone && normalizeIranianPhone(u.phone) === norm) || null;
  }),
  createUser: vi.fn(async (user: UserProfile) => {
    mockUsers.push(user);
    return user;
  }),
  updateUser: vi.fn(async (id: string, updates: Partial<UserProfile>) => {
    const idx = mockUsers.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    mockUsers[idx] = { ...mockUsers[idx], ...updates };
    return mockUsers[idx];
  }),
  deleteUser: vi.fn(async (id: string) => {
    mockUsers = mockUsers.filter((u) => u.id !== id);
    return true;
  }),
  clearAllUsers: vi.fn(async () => {
    mockUsers = [];
    mockRequests = [];
  }),
  getAllRequests: vi.fn(async () => mockRequests.filter((r) => r.status !== 'deleted')),
  getRequestById: vi.fn(async (id: string) => mockRequests.find((r) => r.id === id) || null),
  createRequest: vi.fn(async (req: HostingRequest) => {
    mockRequests.push(req);
    return req;
  }),
  updateRequestStatus: vi.fn(async (id: string, status: any, addr?: string, note?: string) => {
    const idx = mockRequests.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    mockRequests[idx] = {
      ...mockRequests[idx],
      status,
      ...(addr !== undefined ? { exact_address_unlocked: addr } : {}),
      ...(note !== undefined ? { host_response_note: note } : {}),
    };
    return mockRequests[idx];
  }),
}));

import {
  buildNewRequestMessages,
  buildRequestStatusChangedMessages,
  buildVerificationDecisionMessages,
  buildTelegramDeepLink,
  notifyUserNewRequest,
  notifyUserRequestStatusChanged,
  notifyUserVerificationDecision,
} from '@/lib/user-notifications';
import { POST as postUsersRoute } from '@/app/api/users/route';
import { PUT as putUserByIdRoute } from '@/app/api/users/[id]/route';
import {
  GET as getTelegramLinkRoute,
  POST as postTelegramLinkRoute,
  DELETE as deleteTelegramLinkRoute,
} from '@/app/api/telegram/link/route';
import { POST as postTelegramWebhookRoute } from '@/app/api/telegram/webhook/route';
import { AuthProvider } from '@/lib/auth-context';
import OffsiteNotificationsCard from '@/components/notifications/OffsiteNotificationsCard';

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('Off-Site User Notifications (Email & Telegram Bot)', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimits();
    process.env = { ...originalEnv };
    delete process.env.HAMJA_FORCE_SEND_IN_TEST;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_BOT_USERNAME;
    delete process.env.TELEGRAM_WEBHOOK_SECRET;

    mockUsers = [
      {
        id: 'user-maryam',
        full_name: 'مریم رضایی',
        username: 'maryam_r',
        password: hashPassword('pass1234'),
        phone: '09121112233',
        email: 'maryam@example.com',
        telegram_chat_id: '777888999',
        telegram_username: 'maryam_tg',
        city: 'شیراز',
        role: 'both',
        hosting_status: 'ready_for_hosting',
        verification_status: 'approved',
        is_identity_verified: true,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 1,
      },
      {
        id: 'user-mohsen',
        full_name: 'محسن کریمی',
        username: 'mohsen_k',
        password: hashPassword('pass5678'),
        phone: '09124445566',
        city: 'اصفهان',
        role: 'both',
        hosting_status: 'ready_for_hosting',
        verification_status: 'unverified',
        is_identity_verified: false,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 0,
      },
    ];
    mockRequests = [];
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    vi.restoreAllMocks();
  });

  it('builds Persian RTL email and Telegram messages for new request and reminds unverified recipients', () => {
    const unverifiedMsgs = buildNewRequestMessages({
      sender: { full_name: 'مریم رضایی', city: 'شیراز' },
      receiver: {
        full_name: 'محسن کریمی',
        verification_status: 'unverified',
        is_identity_verified: false,
      },
      request: {
        request_type: 'stay_request',
        start_date: '1405/03/01',
        end_date: '1405/03/03',
        guest_count: 1,
        message: 'سلام، برای سفر به اصفهان مزاحمتون می‌شم.',
      },
    });

    expect(unverifiedMsgs.subject).toContain('درخواست اقامت جدید');
    expect(unverifiedMsgs.subject).toContain('مریم رضایی');
    expect(unverifiedMsgs.html).toContain('درخواست اقامت');
    expect(unverifiedMsgs.html).toContain('تکمیل احراز هویت');
    expect(unverifiedMsgs.telegramHtml).toContain('هنوز احراز هویت نشده است');

    const verifiedMsgs = buildNewRequestMessages({
      sender: { full_name: 'مریم رضایی', city: 'شیراز' },
      receiver: {
        full_name: 'سارا رحیمی',
        verification_status: 'approved',
        is_identity_verified: true,
      },
      request: {
        request_type: 'host_invitation',
        start_date: '1405/04/10',
        end_date: '1405/04/12',
        guest_count: 2,
        message: 'خوشحال می‌شم میزبان شما باشم.',
      },
    });

    expect(verifiedMsgs.subject).toContain('دعوت میزبانی جدید');
    expect(verifiedMsgs.html).not.toContain('هنوز احراز هویت نشده است');
    expect(verifiedMsgs.telegramHtml).not.toContain('هنوز احراز هویت نشده است');
  });

  it('builds status-changed and verification decision messages cleanly', () => {
    const accepted = buildRequestStatusChangedMessages({
      receiverName: 'سارا رحیمی',
      request: {
        status: 'accepted',
        request_type: 'stay_request',
        start_date: '1405/03/10',
        end_date: '1405/03/12',
      },
    });
    expect(accepted.subject).toContain('پذیرفته شد');
    expect(accepted.telegramHtml).toContain('شماره تماس و نشانی');

    const declined = buildRequestStatusChangedMessages({
      receiverName: 'سارا رحیمی',
      request: {
        status: 'declined',
        request_type: 'stay_request',
        start_date: '1405/03/10',
        end_date: '1405/03/12',
        host_response_note: JSON.stringify({
          reason: 'سفر کاری در آن تاریخ',
          note: 'امیدوارم دفعه بعد ببینمتون',
        }),
      },
    });
    expect(declined.html).toContain('سفر کاری در آن تاریخ');
    expect(declined.html).toContain('امیدوارم دفعه بعد ببینمتون');
    expect(declined.telegramHtml).toContain('سفر کاری در آن تاریخ');

    const approved = buildVerificationDecisionMessages({
      user: { full_name: 'مریم رضایی' },
      decision: 'approved',
    });
    expect(approved.subject).toContain('تأیید شد');
    expect(approved.telegramHtml).toContain('تأیید شد');

    const rejected = buildVerificationDecisionMessages({
      user: { full_name: 'محسن کریمی' },
      decision: 'rejected',
      reason: 'عکس کارت ملی تار است',
    });
    expect(rejected.html).toContain('عکس کارت ملی تار است');
    expect(rejected.telegramHtml).toContain('عکس کارت ملی تار است');
  });

  it('strips email and telegram_chat_id from public user payloads while preserving for self/admin', () => {
    const publicProfile = sanitizeUserForPublic(mockUsers[0]);
    expect(publicProfile.email).toBeUndefined();
    expect(publicProfile.telegram_chat_id).toBeUndefined();
    expect(publicProfile.telegram_username).toBeUndefined();
    expect(publicProfile.phone).toBeUndefined();

    const selfProfile = sanitizeUserForSelfOrAdmin(mockUsers[0]);
    expect(selfProfile.email).toBe('maryam@example.com');
    expect(selfProfile.telegram_chat_id).toBe('777888999');
    expect(selfProfile.telegram_username).toBe('maryam_tg');
  });

  it('validates and normalizes optional email on registration and profile update', async () => {
    // Reject invalid email on registration
    const badRegReq = new Request('http://localhost/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'تست کاربر',
        username: 'test_email_bad',
        password: 'password123',
        phone: '09127778899',
        email: 'invalid-email',
        city: 'تهران',
      }),
    });
    const badRegRes = await postUsersRoute(badRegReq);
    expect(badRegRes.status).toBe(400);

    // Accept valid email and normalize to lowercase
    const goodRegReq = new Request('http://localhost/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'تست کاربر',
        username: 'test_email_ok',
        password: 'password123',
        phone: '09127778899',
        email: '  TestUser@Gmail.COM ',
        city: 'تهران',
      }),
    });
    const goodRegRes = await postUsersRoute(goodRegReq);
    expect(goodRegRes.status).toBe(201);
    const goodRegJson = await goodRegRes.json();
    expect(goodRegJson.user.email).toBe('testuser@gmail.com');

    // Update email via PUT /api/users/[id] with auth cookie
    const token = createUserSessionToken('user-mohsen');
    const badPutReq = new Request('http://localhost/api/users/user-mohsen', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        cookie: `${USER_SESSION_COOKIE}=${token}`,
      },
      body: JSON.stringify({ email: 'not_valid@' }),
    });
    const badPutRes = await putUserByIdRoute(badPutReq, {
      params: Promise.resolve({ id: 'user-mohsen' }),
    });
    expect(badPutRes.status).toBe(400);

    const goodPutReq = new Request('http://localhost/api/users/user-mohsen', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        cookie: `${USER_SESSION_COOKIE}=${token}`,
      },
      body: JSON.stringify({ email: '  MOHSEN@Example.org ' }),
    });
    const goodPutRes = await putUserByIdRoute(goodPutReq, {
      params: Promise.resolve({ id: 'user-mohsen' }),
    });
    expect(goodPutRes.status).toBe(200);
    const goodPutJson = await goodPutRes.json();
    expect(goodPutJson.user.email).toBe('mohsen@example.org');
  });

  it('links and unlinks Telegram via /api/telegram/link and /api/telegram/webhook', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:fake-token';
    process.env.TELEGRAM_BOT_USERNAME = '@hamja_notify_bot';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'super-secret-hook';
    process.env.HAMJA_FORCE_SEND_IN_TEST = 'true';

    const fetchMock = vi.fn(
      async (_url: RequestInfo | URL, _init?: RequestInit) =>
        new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    globalThis.fetch = fetchMock as typeof fetch;

    // 1. Unauthenticated POST fails with 401
    const unauthRes = await postTelegramLinkRoute(
      new Request('http://localhost/api/telegram/link', { method: 'POST' })
    );
    expect(unauthRes.status).toBe(401);

    // 2. Authenticated POST creates a Telegram-safe one-time deep link token
    const mohsenToken = createUserSessionToken('user-mohsen');
    const linkRes = await postTelegramLinkRoute(
      new Request('http://localhost/api/telegram/link', {
        method: 'POST',
        headers: { cookie: `${USER_SESSION_COOKIE}=${mohsenToken}` },
      })
    );
    expect(linkRes.status).toBe(200);
    const linkData = await linkRes.json();
    expect(linkData.botConfigured).toBe(true);
    expect(linkData.botUsername).toBe('hamja_notify_bot');
    expect(linkData.token).toMatch(/^hl_[a-f0-9]{24}$/);
    expect(linkData.linkUrl).toBe(
      buildTelegramDeepLink(linkData.token)
    );
    expect(linkData.linkUrl).toContain('https://t.me/hamja_notify_bot?start=hl_');

    // 3. Webhook rejects wrong secret token
    const badSecretRes = await postTelegramWebhookRoute(
      new Request('http://localhost/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-bot-api-secret-token': 'wrong-secret',
        },
        body: JSON.stringify({
          message: { chat: { id: 55443322 }, text: `/start ${linkData.token}` },
        }),
      })
    );
    expect(badSecretRes.status).toBe(401);

    // 4. Valid webhook /start <token> links telegram_chat_id and clears one-time token
    const webhookRes = await postTelegramWebhookRoute(
      new Request('http://localhost/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-bot-api-secret-token': 'super-secret-hook',
        },
        body: JSON.stringify({
          message: {
            chat: { id: 55443322 },
            from: { username: 'mohsen_real' },
            text: `/start ${linkData.token}`,
          },
        }),
      })
    );
    expect(webhookRes.status).toBe(200);

    const updatedMohsen = mockUsers.find((u) => u.id === 'user-mohsen')!;
    expect(updatedMohsen.telegram_chat_id).toBe('55443322');
    expect(updatedMohsen.telegram_username).toBe('mohsen_real');
    expect(
      updatedMohsen.verification_docs?.notification_settings?.telegram_link_token
    ).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.telegram.org/bot123456:fake-token/sendMessage'
    );

    // 5. GET reflects connected status
    const statusRes = await getTelegramLinkRoute(
      new Request('http://localhost/api/telegram/link', {
        headers: { cookie: `${USER_SESSION_COOKIE}=${mohsenToken}` },
      })
    );
    const statusJson = await statusRes.json();
    expect(statusJson.connected).toBe(true);
    expect(statusJson.telegramUsername).toBe('mohsen_real');

    // 6. DELETE disconnects Telegram
    const delRes = await deleteTelegramLinkRoute(
      new Request('http://localhost/api/telegram/link', {
        method: 'DELETE',
        headers: { cookie: `${USER_SESSION_COOKIE}=${mohsenToken}` },
      })
    );
    expect(delRes.status).toBe(200);
    expect(mockUsers.find((u) => u.id === 'user-mohsen')?.telegram_chat_id).toBe('');
  });

  it('dispatches Telegram alerts for new request, status change, and verification decision', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '999999:bot-secret';
    process.env.TELEGRAM_BOT_USERNAME = 'hamja_bot';
    process.env.HAMJA_FORCE_SEND_IN_TEST = 'true';

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const maryam = mockUsers[0];
    const mohsen = mockUsers[1];
    const sampleRequest: HostingRequest = {
      id: 'req-1',
      sender_id: mohsen.id,
      sender_name: mohsen.full_name,
      sender_city: mohsen.city,
      receiver_id: maryam.id,
      receiver_name: maryam.full_name,
      receiver_city: maryam.city,
      start_date: '1405/03/05',
      end_date: '1405/03/07',
      guest_count: 1,
      message: 'سلام، قصد سفر به شیراز دارم',
      status: 'pending',
      request_type: 'stay_request',
      created_at: new Date().toISOString(),
    };

    const res1 = await notifyUserNewRequest({
      sender: mohsen,
      receiver: maryam,
      request: sampleRequest,
    });
    expect(res1.telegram.sent).toBe(true);

    const res2 = await notifyUserRequestStatusChanged({
      sender: maryam,
      receiverName: mohsen.full_name,
      request: { ...sampleRequest, status: 'accepted' },
    });
    expect(res2.telegram.sent).toBe(true);

    const res3 = await notifyUserVerificationDecision({
      user: maryam,
      decision: 'approved',
    });
    expect(res3.telegram.sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('renders OffsiteNotificationsCard and saves user email + initiates Telegram link', async () => {
    window.localStorage.setItem(
      'hamja_current_user_clean_v1',
      JSON.stringify(mockUsers[1]) // Mohsen (no email, no telegram yet)
    );

    const openSpy = vi.fn();
    window.open = openSpy;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/auth/me')) {
        return new Response(
          JSON.stringify({ authenticated: true, user: mockUsers[1] }),
          { status: 200 }
        );
      }
      if (url.includes('/api/users/user-mohsen') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body || '{}'));
        mockUsers[1] = { ...mockUsers[1], ...body };
        return new Response(
          JSON.stringify({ success: true, user: mockUsers[1] }),
          { status: 200 }
        );
      }
      if (url.includes('/api/users')) {
        return new Response(
          JSON.stringify({ success: true, users: mockUsers }),
          { status: 200 }
        );
      }
      if (url.includes('/api/telegram/link') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            success: true,
            botConfigured: true,
            botUsername: 'hamja_bot',
            linkUrl: 'https://t.me/hamja_bot?start=hl_test123',
            token: 'hl_test123',
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });
    globalThis.fetch = fetchMock as any;

    render(
      <AuthProvider>
        <OffsiteNotificationsCard />
      </AuthProvider>
    );

    const emailInput = await screen.findByPlaceholderText('name@gmail.com');
    fireEvent.change(emailInput, { target: { value: 'Mohsen.New@Gmail.com' } });

    const saveBtn = screen.getByRole('button', { name: /ذخیره ایمیل/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockUsers[1].email).toBe('mohsen.new@gmail.com');
    });

    const tgBtn = screen.getByRole('button', { name: /اتصال تلگرام/i });
    fireEvent.click(tgBtn);

    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith(
        'https://t.me/hamja_bot?start=hl_test123',
        '_blank',
        'noopener,noreferrer'
      );
    });
  });
});
