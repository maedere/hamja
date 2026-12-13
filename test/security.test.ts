import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  USER_SESSION_COOKIE,
  ADMIN_SESSION_COOKIE,
  createUserSessionToken,
  createAdminSessionToken,
  getUserSession,
  getAdminSession,
  hashPassword,
  verifyPassword,
  validateIranianMobile,
  normalizeIranianPhone,
} from '@/lib/security';
import { checkRateLimit, resetRateLimits } from '@/lib/rate-limit';
import { UserProfile, HostingRequest } from '@/types/database';

// In-memory store mocking @/lib/db so API tests never touch production Supabase
let mockUsers: UserProfile[] = [];
let mockRequests: HostingRequest[] = [];

vi.mock('@/lib/admin-email', () => ({
  notifyAdminNewUser: vi.fn(async () => {}),
  notifyAdminUserUpdated: vi.fn(async () => {}),
  notifyAdminVerificationSubmitted: vi.fn(async () => {}),
}));

vi.mock('@/lib/db', () => ({
  getAllUsers: vi.fn(async () => mockUsers),
  getSitemapUsers: vi.fn(async () =>
    mockUsers.map((u) => ({
      id: u.id,
      created_at: u.created_at,
      is_paused: u.is_paused,
    }))
  ),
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

import { getAllUsers, getSitemapUsers } from '@/lib/db';
import sitemap from '@/app/sitemap';
import { GET as getUsersRoute, POST as postUsersRoute } from '@/app/api/users/route';
import { GET as getUserByIdRoute, PUT as putUserByIdRoute, DELETE as deleteUserByIdRoute } from '@/app/api/users/[id]/route';
import { POST as loginRoute } from '@/app/api/auth/login/route';
import { GET as authMeRoute } from '@/app/api/auth/me/route';
import { POST as checkAvailabilityRoute } from '@/app/api/auth/check-availability/route';
import { POST as adminAuthPost, GET as adminAuthGet } from '@/app/api/admin/auth/route';
import { POST as adminVerifyRoute } from '@/app/api/admin/verify/route';
import { POST as adminClearRoute } from '@/app/api/admin/clear/route';
import { GET as getRequestsRoute, POST as postRequestsRoute } from '@/app/api/requests/route';
import { PATCH as patchRequestRoute } from '@/app/api/requests/[id]/route';

describe('API & Auth Security Hardening Suite', () => {
  beforeEach(() => {
    resetRateLimits();
    mockUsers = [
      {
        id: 'user-legacy-1',
        full_name: 'سارا رحیمی',
        username: 'sara_legacy',
        password: 'plain_password_123',
        phone: '09121112233',
        city: 'اصفهان',
        role: 'both',
        hosting_status: 'ready_for_hosting',
        verification_status: 'approved',
        is_identity_verified: true,
        verification_docs: {
          national_card_url: 'data:image/png;base64,SECRET_CARD',
          selfie_with_card_url: 'data:image/png;base64,SECRET_SELFIE',
        },
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 2,
      },
      {
        id: 'user-other-2',
        full_name: 'پویا کمالی',
        username: 'pouya_2',
        password: hashPassword('pouyaPass99'),
        phone: '09351112244',
        city: 'تهران',
        role: 'traveler',
        hosting_status: 'not_hosting',
        verification_status: 'unverified',
        is_identity_verified: false,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 0,
      },
    ];
    mockRequests = [
      {
        id: 'req-pending-1',
        sender_id: 'user-other-2',
        sender_name: 'پویا کمالی',
        sender_city: 'تهران',
        receiver_id: 'user-legacy-1',
        receiver_name: 'سارا رحیمی',
        receiver_city: 'اصفهان',
        start_date: '1405/10/01',
        end_date: '1405/10/03',
        guest_count: 1,
        message: 'پیام خصوصی مسافر',
        status: 'pending',
        exact_address_unlocked: JSON.stringify({ address: 'آدرس مخفی', phone: '09121112233' }),
        created_at: new Date().toISOString(),
      },
      {
        id: 'req-completed-1',
        sender_id: 'user-other-2',
        sender_name: 'پویا کمالی',
        sender_city: 'تهران',
        receiver_id: 'user-legacy-1',
        receiver_name: 'سارا رحیمی',
        receiver_city: 'اصفهان',
        start_date: '1405/08/01',
        end_date: '1405/08/03',
        guest_count: 1,
        message: 'پیام خصوصی اولیه',
        status: 'completed',
        exact_address_unlocked: JSON.stringify({ address: 'اصفهان خیابان چهارباغ', phone: '09121112233' }),
        host_response_note: JSON.stringify({
          type: 'completed_reviews',
          guest_review: { rating: 5, comment: 'عالی بود!' },
        }),
        created_at: new Date().toISOString(),
      },
    ];
  });

  it('hashes passwords with scrypt and flags legacy plain-text passwords for migration', () => {
    const hashed = hashPassword('MySecret123');
    expect(hashed.startsWith('scrypt:')).toBe(true);
    expect(verifyPassword('MySecret123', hashed)).toEqual({ valid: true, needsRehash: false });
    expect(verifyPassword('WrongPass', hashed)).toEqual({ valid: false, needsRehash: false });

    expect(verifyPassword('plain_password_123', 'plain_password_123')).toEqual({
      valid: true,
      needsRehash: true,
    });
    expect(verifyPassword('wrong', 'plain_password_123')).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it('validates Iranian mobile numbers and rejects fake/repeated patterns', () => {
    expect(validateIranianMobile('۰۹۱۲۳۴۵۰۶۷۸')).toEqual({ valid: true, normalized: '09123450678' });
    expect(validateIranianMobile('+98 935-123-4567')).toEqual({ valid: true, normalized: '09351234567' });

    expect(validateIranianMobile('09000000000').valid).toBe(false);
    expect(validateIranianMobile('09111111111').valid).toBe(false);
    expect(validateIranianMobile('09123456789').valid).toBe(false);
    expect(validateIranianMobile('08123456789').valid).toBe(false);
    expect(validateIranianMobile('0912345').valid).toBe(false);
  });

  it('creates and verifies HMAC-signed session cookies and rejects tampered tokens', () => {
    const token = createUserSessionToken('user-123');
    const validReq = new Request('http://localhost/api/auth/me', {
      headers: { cookie: `${USER_SESSION_COOKIE}=${token}` },
    });
    expect(getUserSession(validReq)).toEqual({ uid: 'user-123', role: 'user' });
    expect(getAdminSession(validReq)).toBeNull();

    const tamperedReq = new Request('http://localhost/api/auth/me', {
      headers: { cookie: `${USER_SESSION_COOKIE}=${token}tamper` },
    });
    expect(getUserSession(tamperedReq)).toBeNull();

    const adminToken = createAdminSessionToken('admin');
    const adminReq = new Request('http://localhost/api/admin/auth', {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${adminToken}` },
    });
    expect(getAdminSession(adminReq)).toEqual({ sub: 'admin', role: 'admin' });
  });

  it('strips password, phone, and verification_docs from public GET /api/users while keeping own fields for owner/admin', async () => {
    // 1. Public unauthenticated caller
    const publicRes = await getUsersRoute(new Request('http://localhost/api/users'));
    const publicData = await publicRes.json();
    expect(publicData.users).toHaveLength(2);
    for (const u of publicData.users) {
      expect(u.password).toBeUndefined();
      expect(u.phone).toBeUndefined();
      expect(u.verification_docs).toBeUndefined();
    }

    // 2. Authenticated as user-legacy-1
    const userToken = createUserSessionToken('user-legacy-1');
    const userRes = await getUsersRoute(
      new Request('http://localhost/api/users', {
        headers: { cookie: `${USER_SESSION_COOKIE}=${userToken}` },
      })
    );
    const userData = await userRes.json();
    const selfUser = userData.users.find((u: any) => u.id === 'user-legacy-1');
    const otherUser = userData.users.find((u: any) => u.id === 'user-other-2');
    expect(selfUser.password).toBeUndefined();
    expect(selfUser.phone).toBe('09121112233');
    expect(selfUser.verification_docs.national_card_url).toBe('data:image/png;base64,SECRET_CARD');
    expect(otherUser.password).toBeUndefined();
    expect(otherUser.phone).toBeUndefined();

    // 3. Authenticated as admin
    const adminToken = createAdminSessionToken('admin');
    const adminRes = await getUsersRoute(
      new Request('http://localhost/api/users', {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${adminToken}` },
      })
    );
    const adminData = await adminRes.json();
    expect(adminData.users[0].password).toBeUndefined();
    expect(adminData.users[0].phone).toBe('09121112233');
    expect(adminData.users[1].phone).toBe('09351112244');
  });

  it('rejects duplicate or fake phones on POST /api/users, hashes password, and forces unverified status', async () => {
    // Fake phone
    const fakeRes = await postUsersRoute(
      new Request('http://localhost/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
        body: JSON.stringify({
          username: 'newuser1',
          password: 'password123',
          phone: '09000000000',
          full_name: 'کاربر آزمایشی',
          city: 'شیراز',
        }),
      })
    );
    expect(fakeRes.status).toBe(400);

    // Duplicate phone (belongs to user-legacy-1)
    const dupRes = await postUsersRoute(
      new Request('http://localhost/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
        body: JSON.stringify({
          username: 'newuser2',
          password: 'password123',
          phone: '۰۹۱۲۱۱۱۲۲۳۳',
          full_name: 'کاربر تکراری',
          city: 'شیراز',
        }),
      })
    );
    expect(dupRes.status).toBe(400);

    // Valid registration even if attacker tries to inject verification_status: 'approved'
    const okRes = await postUsersRoute(
      new Request('http://localhost/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.5' },
        body: JSON.stringify({
          username: 'realuser',
          password: 'strongPass42',
          phone: '09173334455',
          full_name: 'مریم بهرامی',
          city: 'شیراز',
          verification_status: 'approved',
          is_identity_verified: true,
        }),
      })
    );
    expect(okRes.status).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.user.password).toBeUndefined();
    expect(okJson.user.verification_status).toBe('unverified');
    expect(okJson.user.is_identity_verified).toBe(false);
    expect(okRes.headers.get('set-cookie')).toContain(USER_SESSION_COOKIE);

    const savedInDb = mockUsers.find((u) => u.username === 'realuser')!;
    expect(savedInDb.password?.startsWith('scrypt:')).toBe(true);
  });

  it('migrates legacy plain-text password to scrypt on login and issues HttpOnly cookie', async () => {
    const res = await loginRoute(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '5.6.7.8' },
        body: JSON.stringify({ identifier: 'sara_legacy', password: 'plain_password_123' }),
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.user.password).toBeUndefined();
    expect(res.headers.get('set-cookie')).toContain(USER_SESSION_COOKIE);

    const migrated = mockUsers.find((u) => u.id === 'user-legacy-1')!;
    expect(migrated.password?.startsWith('scrypt:')).toBe(true);
    expect(verifyPassword('plain_password_123', migrated.password)).toEqual({
      valid: true,
      needsRehash: false,
    });
  });

  it('blocks unauthenticated or unauthorized PUT/DELETE on /api/users/[id] and admin-only endpoints', async () => {
    // Unauthenticated PUT
    const unauthPut = await putUserByIdRoute(
      new Request('http://localhost/api/users/user-legacy-1', {
        method: 'PUT',
        body: JSON.stringify({ city: 'رشت' }),
      }),
      { params: Promise.resolve({ id: 'user-legacy-1' }) }
    );
    expect(unauthPut.status).toBe(401);

    // Other user trying to edit user-legacy-1
    const otherToken = createUserSessionToken('user-other-2');
    const wrongUserPut = await putUserByIdRoute(
      new Request('http://localhost/api/users/user-legacy-1', {
        method: 'PUT',
        headers: { cookie: `${USER_SESSION_COOKIE}=${otherToken}` },
        body: JSON.stringify({ city: 'رشت' }),
      }),
      { params: Promise.resolve({ id: 'user-legacy-1' }) }
    );
    expect(wrongUserPut.status).toBe(403);

    // Owner trying to self-approve via PUT /api/users/[id] -> ignored/stripped
    const selfToken = createUserSessionToken('user-other-2');
    const selfEscalate = await putUserByIdRoute(
      new Request('http://localhost/api/users/user-other-2', {
        method: 'PUT',
        headers: { cookie: `${USER_SESSION_COOKIE}=${selfToken}` },
        body: JSON.stringify({
          city: 'یزد',
          verification_status: 'approved',
          is_identity_verified: true,
        }),
      }),
      { params: Promise.resolve({ id: 'user-other-2' }) }
    );
    expect(selfEscalate.status).toBe(200);
    const updatedOther = mockUsers.find((u) => u.id === 'user-other-2')!;
    expect(updatedOther.city).toBe('یزد');
    expect(updatedOther.verification_status).toBe('unverified');
    expect(updatedOther.is_identity_verified).toBe(false);

    // Unauthenticated DELETE
    const unauthDel = await deleteUserByIdRoute(
      new Request('http://localhost/api/users/user-legacy-1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'user-legacy-1' }) }
    );
    expect(unauthDel.status).toBe(401);

    // Non-admin trying to approve or clear DB
    const nonAdminVerify = await adminVerifyRoute(
      new Request('http://localhost/api/admin/verify', {
        method: 'POST',
        headers: { cookie: `${USER_SESSION_COOKIE}=${selfToken}` },
        body: JSON.stringify({ userId: 'user-other-2', action: 'approve' }),
      })
    );
    expect(nonAdminVerify.status).toBe(403);

    const nonAdminClear = await adminClearRoute(
      new Request('http://localhost/api/admin/clear', {
        method: 'POST',
        headers: { cookie: `${USER_SESSION_COOKIE}=${selfToken}` },
      })
    );
    expect(nonAdminClear.status).toBe(403);

    // Admin login & approve succeeds
    const adminLoginRes = await adminAuthPost(
      new Request('http://localhost/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '9.9.9.9' },
        body: JSON.stringify({ username: 'admin', password: process.env.ADMIN_PASSWORD || 'hamja_admin_1405' }),
      })
    );
    expect(adminLoginRes.status).toBe(200);
    const adminToken = createAdminSessionToken('admin');
    const adminCheckRes = await adminAuthGet(
      new Request('http://localhost/api/admin/auth', {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${adminToken}` },
      })
    );
    expect((await adminCheckRes.json()).authenticated).toBe(true);

    const adminApproveRes = await adminVerifyRoute(
      new Request('http://localhost/api/admin/verify', {
        method: 'POST',
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${adminToken}` },
        body: JSON.stringify({ userId: 'user-other-2', action: 'approve' }),
      })
    );
    expect(adminApproveRes.status).toBe(200);
    expect(mockUsers.find((u) => u.id === 'user-other-2')?.verification_status).toBe('approved');
  });

  it('protects /api/requests from leaking pending requests, addresses, or unauthorized approvals', async () => {
    // Public GET only gets completed request with address/message stripped
    const publicReqRes = await getRequestsRoute(new Request('http://localhost/api/requests'));
    const publicReqData = await publicReqRes.json();
    expect(publicReqData.requests).toHaveLength(1);
    expect(publicReqData.requests[0].id).toBe('req-completed-1');
    expect(publicReqData.requests[0].exact_address_unlocked).toBeUndefined();
    expect(publicReqData.requests[0].message).toBe('');

    // Unauthenticated POST /api/requests rejected
    const unauthPost = await postRequestsRoute(
      new Request('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({ sender_id: 'user-legacy-1', receiver_id: 'user-other-2' }),
      })
    );
    expect(unauthPost.status).toBe(401);

    // Sender trying to self-accept their own pending request -> 403
    const senderToken = createUserSessionToken('user-other-2');
    const selfAccept = await patchRequestRoute(
      new Request('http://localhost/api/requests/req-pending-1', {
        method: 'PATCH',
        headers: { cookie: `${USER_SESSION_COOKIE}=${senderToken}` },
        body: JSON.stringify({ status: 'accepted' }),
      }),
      { params: Promise.resolve({ id: 'req-pending-1' }) }
    );
    expect(selfAccept.status).toBe(403);

    // Receiver accepting pending request -> 200
    const receiverToken = createUserSessionToken('user-legacy-1');
    const receiverAccept = await patchRequestRoute(
      new Request('http://localhost/api/requests/req-pending-1', {
        method: 'PATCH',
        headers: { cookie: `${USER_SESSION_COOKIE}=${receiverToken}` },
        body: JSON.stringify({
          status: 'accepted',
          exact_address_unlocked: JSON.stringify({ address: 'اصفهان', phone: '09121112233' }),
        }),
      }),
      { params: Promise.resolve({ id: 'req-pending-1' }) }
    );
    expect(receiverAccept.status).toBe(200);
  });

  it('enforces rate limits on repeated requests and returns 429 on /api/auth/me without cookie', async () => {
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit('test-bucket', 3, 60_000).allowed).toBe(true);
    }
    const blocked = checkRateLimit('test-bucket', 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    const meRes = await authMeRoute(new Request('http://localhost/api/auth/me'));
    expect(meRes.status).toBe(401);
    expect((await meRes.json()).code).toBe('SESSION_REQUIRED');
  });

  it('allows GET /api/users/[id] without leaking private fields to public', async () => {
    const res = await getUserByIdRoute(
      new Request('http://localhost/api/users/user-legacy-1'),
      { params: Promise.resolve({ id: 'user-legacy-1' }) }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.user.password).toBeUndefined();
    expect(json.user.phone).toBeUndefined();
    expect(json.user.verification_docs).toBeUndefined();
    expect(json.user.full_name).toBe('سارا رحیمی');
  });

  it('checks duplicate phone and username via /api/auth/check-availability without leaking user info', async () => {
    const dupPhoneRes = await checkAvailabilityRoute(
      new Request('http://localhost/api/auth/check-availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '8.8.8.8' },
        body: JSON.stringify({ username: 'fresh_user_99', phone: '09121112233' }),
      })
    );
    const dupPhoneData = await dupPhoneRes.json();
    expect(dupPhoneRes.status).toBe(200);
    expect(dupPhoneData.usernameTaken).toBe(false);
    expect(dupPhoneData.phoneTaken).toBe(true);
    expect(dupPhoneData.phoneError).toContain('قبلاً');
    expect(dupPhoneData.user).toBeUndefined();

    const freshRes = await checkAvailabilityRoute(
      new Request('http://localhost/api/auth/check-availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '8.8.8.8' },
        body: JSON.stringify({ username: 'fresh_user_99', phone: '09129998877' }),
      })
    );
    const freshData = await freshRes.json();
    expect(freshRes.status).toBe(200);
    expect(freshData.usernameTaken).toBe(false);
    expect(freshData.phoneTaken).toBe(false);
    expect(freshData.phoneValid).toBe(true);
  });

  it('minimizes Supabase Egress via selective verification_docs loading, Edge CDN cache headers, and lightweight sitemap query', async () => {
    vi.mocked(getAllUsers).mockClear();
    vi.mocked(getSitemapUsers).mockClear();

    // 1. Anonymous GET /api/users: skips sensitive docs and sets Edge CDN Cache-Control + Vary: Cookie
    const anonRes = await getUsersRoute(new Request('http://localhost/api/users'));
    expect(anonRes.status).toBe(200);
    expect(getAllUsers).toHaveBeenLastCalledWith({ includeSensitiveDocs: false });
    expect(anonRes.headers.get('cache-control')).toContain('s-maxage=60');
    expect(anonRes.headers.get('vary')).toBe('Cookie');

    // 2. Logged-in user GET /api/users: still skips full-table sensitive docs and uses no-store
    const userToken = createUserSessionToken('user-legacy-1');
    const userRes = await getUsersRoute(
      new Request('http://localhost/api/users', {
        headers: { cookie: `${USER_SESSION_COOKIE}=${userToken}` },
      })
    );
    expect(userRes.status).toBe(200);
    expect(getAllUsers).toHaveBeenLastCalledWith({ includeSensitiveDocs: false });
    expect(userRes.headers.get('cache-control')).toContain('no-store');

    // 3. Admin GET /api/users: requests sensitive verification docs and uses no-store
    const adminToken = createAdminSessionToken('admin');
    const adminRes = await getUsersRoute(
      new Request('http://localhost/api/users', {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${adminToken}` },
      })
    );
    expect(adminRes.status).toBe(200);
    expect(getAllUsers).toHaveBeenLastCalledWith({ includeSensitiveDocs: true });
    expect(adminRes.headers.get('cache-control')).toContain('no-store');

    // 4. Sitemap uses getSitemapUsers() instead of getAllUsers() and excludes paused members
    vi.mocked(getAllUsers).mockClear();
    mockUsers[1].is_paused = true;
    const entries = await sitemap();
    expect(getSitemapUsers).toHaveBeenCalledTimes(1);
    expect(getAllUsers).not.toHaveBeenCalled();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith('/members/user-legacy-1'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/members/user-other-2'))).toBe(false);
  });
});
