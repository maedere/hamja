import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { UserProfile, HostingRequest, RequestStatus } from '@/types/database';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

import {
  getSupabaseUrl,
  getSupabaseAnonKey,
  getSupabaseServiceRoleKey,
  getProfilesTableName,
  getRequestsTableName,
  isPreviewDeployment,
  shouldUsePreviewTablePrefix,
} from '@/lib/supabase/config';
import { normalizeIranianPhone, toEnglishDigitsServer } from '@/lib/security';

function getDbFilePath(): string {
  if (isPreviewDeployment()) {
    return path.join(os.tmpdir(), 'hamja_preview_db.json');
  }
  return path.join(process.cwd(), 'data', 'hamja_db.json');
}

function isMissingPreviewTableError(error: any): boolean {
  if (!shouldUsePreviewTablePrefix() || !error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '');
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('Could not find the table') ||
    msg.includes('does not exist')
  );
}

// Check if Supabase credentials are configured
export function isSupabaseEnabled(): boolean {
  return Boolean(
    getSupabaseUrl() &&
    (getSupabaseServiceRoleKey() || getSupabaseAnonKey())
  );
}

function getSupabase() {
  const cleanUrl = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey() || getSupabaseAnonKey();
  if (!cleanUrl || !key) return null;
  try {
    return createSupabaseClient(cleanUrl, key);
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
}

interface LocalDatabaseSchema {
  users: UserProfile[];
  requests: HostingRequest[];
}

const DEFAULT_DB: LocalDatabaseSchema = {
  users: [],
  requests: [],
};

// Memory cache scoped per DB path to avoid cross-environment bleed
let memCache: LocalDatabaseSchema | null = null;
let memCachePath: string | null = null;

async function ensureLocalDb(): Promise<LocalDatabaseSchema> {
  const dbPath = getDbFilePath();
  if (memCache && memCachePath === dbPath) return memCache;

  try {
    const dir = path.dirname(dbPath);
    await fs.mkdir(dir, { recursive: true });
    const content = await fs.readFile(dbPath, 'utf-8');
    memCache = JSON.parse(content) as LocalDatabaseSchema;
    memCachePath = dbPath;
    if (!Array.isArray(memCache.users)) memCache.users = [];
    if (!Array.isArray(memCache.requests)) memCache.requests = [];
    return memCache;
  } catch {
    memCache = { users: [], requests: [] };
    memCachePath = dbPath;
    return memCache;
  }
}

async function persistLocalDb(data: LocalDatabaseSchema): Promise<void> {
  const dbPath = getDbFilePath();
  memCache = data;
  memCachePath = dbPath;
  try {
    const dir = path.dirname(dbPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(dbPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Read-only filesystem in serverless environments (Vercel)
  }
}

// ==========================================
// User / Profile Operations
// ==========================================

// Helper to serialize UserProfile for Supabase schema compatibility
// Stores home details inside verification_docs.home_details, pause state inside verification_docs.account_settings,
// and user email inside verification_docs.notification_settings (JSONB) so Postgres doesn't reject missing columns
function serializeProfileForSupabase(
  profile: Partial<UserProfile>,
  existingVerificationDocs?: UserProfile['verification_docs'] & { account_settings?: any }
): any {
  const copy: any = { ...profile };
  const baseDocs: any = {
    ...(existingVerificationDocs || {}),
    ...(copy.verification_docs || {}),
  };

  const homeDetails = {
    ...(baseDocs.home_details || {}),
    ...(copy.amenities !== undefined ? { amenities: copy.amenities } : {}),
    ...(copy.neighborhood_name !== undefined ? { neighborhood_name: copy.neighborhood_name } : {}),
    ...(copy.home_description !== undefined ? { home_description: copy.home_description } : {}),
    ...(copy.home_photos !== undefined ? { home_photos: copy.home_photos } : {}),
  };

  const hasHomeDetails = Object.keys(homeDetails).length > 0;
  if (hasHomeDetails) {
    baseDocs.home_details = homeDetails;
  }

  const accountSettings = {
    ...(baseDocs.account_settings || {}),
    ...(copy.is_paused !== undefined ? { is_paused: copy.is_paused } : {}),
    ...(copy.paused_at !== undefined ? { paused_at: copy.paused_at } : {}),
    ...(copy.previous_hosting_status !== undefined
      ? { previous_hosting_status: copy.previous_hosting_status }
      : {}),
  };

  const hasAccountSettings = Object.keys(accountSettings).length > 0;
  if (hasAccountSettings) {
    baseDocs.account_settings = accountSettings;
  }

  const notificationSettings: Record<string, any> = {
    ...(baseDocs.notification_settings || {}),
  };
  let touchedNotificationSettings = false;

  if (copy.email !== undefined) {
    touchedNotificationSettings = true;
    if (copy.email) {
      notificationSettings.email = copy.email;
    } else {
      delete notificationSettings.email;
    }
  }

  const hasNotificationSettings =
    touchedNotificationSettings || Object.keys(notificationSettings).length > 0;
  if (hasNotificationSettings) {
    baseDocs.notification_settings = notificationSettings;
  }

  if (
    copy.verification_docs !== undefined ||
    hasHomeDetails ||
    hasAccountSettings ||
    hasNotificationSettings
  ) {
    copy.verification_docs = baseDocs;
  }

  // Remove top-level custom properties not in Supabase profiles schema
  delete copy.amenities;
  delete copy.neighborhood_name;
  delete copy.home_description;
  delete copy.home_photos;
  delete copy.is_paused;
  delete copy.paused_at;
  delete copy.previous_hosting_status;
  delete copy.email;

  return copy;
}

function deserializeProfileFromSupabase(raw: any): UserProfile {
  if (!raw) return raw;
  const p: any = { ...raw };

  const homeDetails = p.verification_docs?.home_details || p.home_details;
  if (homeDetails) {
    if (homeDetails.amenities && !p.amenities) p.amenities = homeDetails.amenities;
    if (homeDetails.neighborhood_name && !p.neighborhood_name) p.neighborhood_name = homeDetails.neighborhood_name;
    if (homeDetails.home_description && !p.home_description) p.home_description = homeDetails.home_description;
    if (homeDetails.home_photos && !p.home_photos) p.home_photos = homeDetails.home_photos;
  }

  const accountSettings = p.verification_docs?.account_settings || p.account_settings;
  if (accountSettings) {
    if (accountSettings.is_paused !== undefined && p.is_paused === undefined) {
      p.is_paused = Boolean(accountSettings.is_paused);
    }
    if (accountSettings.paused_at !== undefined && p.paused_at === undefined) {
      p.paused_at = accountSettings.paused_at || undefined;
    }
    if (accountSettings.previous_hosting_status !== undefined && p.previous_hosting_status === undefined) {
      p.previous_hosting_status = accountSettings.previous_hosting_status;
    }
  }

  const notificationSettings = p.verification_docs?.notification_settings || p.notification_settings;
  if (notificationSettings) {
    if (notificationSettings.email && !p.email) p.email = notificationSettings.email;
  }

  if (!p.verification_docs && p.submitted_at) {
    p.verification_docs = { submitted_at: p.submitted_at };
  }

  // Clean up projection helper fields
  delete p.home_details;
  delete p.account_settings;
  delete p.notification_settings;
  delete p.submitted_at;

  return p as UserProfile;
}

const PUBLIC_PROFILE_COLUMNS = [
  'id',
  'full_name',
  'avatar_url',
  'phone',
  'instagram',
  'city',
  'province',
  'age',
  'job_education',
  'role',
  'can_host',
  'hosting_status',
  'max_guests',
  'guest_preference',
  'sleeping_arrangement',
  'house_rules',
  'target_destination',
  'target_travel_dates',
  'target_guests_count',
  'bio_headline',
  'about_me',
  'interests',
  'languages',
  'favorite_destinations',
  'agreed_to_provide_id',
  'agreed_to_respect_house_rules',
  'agreed_to_hamja_terms',
  'username',
  'verification_status',
  'is_identity_verified',
  'rejection_reason',
  'member_since_year',
  'response_rate_percent',
  'hosting_count',
  'last_active',
  'created_at',
  'home_details:verification_docs->home_details',
  'account_settings:verification_docs->account_settings',
  'notification_settings:verification_docs->notification_settings',
  'submitted_at:verification_docs->>submitted_at',
].join(',');

const SITEMAP_PROFILE_COLUMNS = [
  'id',
  'created_at',
  'account_settings:verification_docs->account_settings',
].join(',');

const PUBLIC_USERS_CACHE_TTL_MS = 60 * 1000;
const SITEMAP_CACHE_TTL_MS = 10 * 60 * 1000;

const publicUsersCache = new Map<string, { data: UserProfile[]; expiresAt: number }>();
const sitemapUsersCache = new Map<
  string,
  { data: Array<{ id: string; created_at?: string; is_paused?: boolean }>; expiresAt: number }
>();

function invalidateUsersCache(table?: string) {
  if (table) {
    publicUsersCache.delete(table);
    sitemapUsersCache.delete(table);
  } else {
    publicUsersCache.clear();
    sitemapUsersCache.clear();
  }
}

export async function getAllUsers(options?: {
  includeSensitiveDocs?: boolean;
}): Promise<UserProfile[]> {
  const includeSensitiveDocs = Boolean(options?.includeSensitiveDocs);
  const table = getProfilesTableName();
  const useCache = !includeSensitiveDocs && process.env.NODE_ENV !== 'test';

  if (useCache) {
    const cached = publicUsersCache.get(table);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const supabase = getSupabase();
  if (supabase) {
    const selectClause = includeSensitiveDocs ? '*' : PUBLIC_PROFILE_COLUMNS;
    let { data, error } = await supabase
      .from(table)
      .select(selectClause)
      .order('created_at', { ascending: false });

    // Safety fallback if an older schema lacks a projected column
    if (error && !includeSensitiveDocs) {
      const retry = await supabase
        .from(table)
        .select('*')
        .order('created_at', { ascending: false });
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error('Supabase getAllUsers error:', error);
      // Fallback to local
    } else if (data) {
      const mapped = data.map(deserializeProfileFromSupabase);
      if (useCache) {
        publicUsersCache.set(table, {
          data: mapped,
          expiresAt: Date.now() + PUBLIC_USERS_CACHE_TTL_MS,
        });
      }
      return mapped;
    }
  }

  const db = await ensureLocalDb();
  return db.users;
}

export async function getSitemapUsers(): Promise<
  Array<{ id: string; created_at?: string; is_paused?: boolean }>
> {
  const table = getProfilesTableName();
  const useCache = process.env.NODE_ENV !== 'test';

  if (useCache) {
    const cached = sitemapUsersCache.get(table);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const supabase = getSupabase();
  if (supabase) {
    let { data, error } = await supabase
      .from(table)
      .select(SITEMAP_PROFILE_COLUMNS)
      .order('created_at', { ascending: false });

    if (error) {
      const retry = await supabase
        .from(table)
        .select('id,created_at')
        .order('created_at', { ascending: false });
      data = retry.data as any;
      error = retry.error;
    }

    if (!error && data) {
      const mapped = data.map((row: any) => ({
        id: String(row.id),
        created_at: row.created_at || undefined,
        is_paused: Boolean(row.account_settings?.is_paused),
      }));
      if (useCache) {
        sitemapUsersCache.set(table, {
          data: mapped,
          expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS,
        });
      }
      return mapped;
    }
  }

  const db = await ensureLocalDb();
  return db.users.map((u) => ({
    id: u.id,
    created_at: u.created_at,
    is_paused: u.is_paused,
  }));
}

export async function getUserById(id: string): Promise<UserProfile | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from(getProfilesTableName())
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (data) {
      return deserializeProfileFromSupabase(data);
    }

    if (!error) {
      return null;
    }
  }

  const db = await ensureLocalDb();
  return db.users.find((u) => u.id === id) || null;
}

function sanitizePostgrestValue(val: string): string {
  return val.replace(/[,()\\"]/g, '').trim();
}

export async function getUserByUsername(identifier: string): Promise<UserProfile | null> {
  const english = toEnglishDigitsServer(identifier).trim().toLowerCase();
  const clean = sanitizePostgrestValue(english);
  if (!clean) return null;

  const normalizedPhone = normalizeIranianPhone(english);
  const supabase = getSupabase();
  if (supabase) {
    const orParts = [
      `username.ilike.${clean}`,
      `phone.eq.${clean}`,
      `instagram.ilike.${clean}`,
    ];
    if (normalizedPhone && normalizedPhone !== clean) {
      orParts.push(`phone.eq.${normalizedPhone}`);
    }

    const { data, error } = await supabase
      .from(getProfilesTableName())
      .select('*')
      .or(orParts.join(','))
      .limit(1);

    if (data && data.length > 0) {
      return deserializeProfileFromSupabase(data[0]);
    }

    if (!error) {
      return null;
    }
  }

  const db = await ensureLocalDb();
  return (
    db.users.find(
      (u) =>
        u.username?.toLowerCase() === clean ||
        (u.phone &&
          (u.phone.replace(/\s+/g, '') === clean ||
            (normalizedPhone && normalizeIranianPhone(u.phone) === normalizedPhone))) ||
        u.instagram?.toLowerCase() === clean
    ) || null
  );
}

export async function getUserByPhone(phone: string): Promise<UserProfile | null> {
  const normalized = normalizeIranianPhone(phone);
  if (!normalized) return null;

  const supabase = getSupabase();
  if (supabase) {
    const table = getProfilesTableName();
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('phone', normalized)
      .limit(1);

    if (data && data.length > 0) {
      return deserializeProfileFromSupabase(data[0]);
    }

    // Also check if legacy formatting exists in Supabase
    const { data: allData, error: allError } = await supabase
      .from(table)
      .select('id, phone');

    if (!allError && allData) {
      const matched = allData.find((row: any) => normalizeIranianPhone(row.phone) === normalized);
      if (matched?.id) {
        return getUserById(matched.id);
      }
      return null;
    }

    if (!error) {
      return null;
    }
  }

  const db = await ensureLocalDb();
  return db.users.find((u) => u.phone && normalizeIranianPhone(u.phone) === normalized) || null;
}

export async function createUser(profile: UserProfile): Promise<UserProfile> {
  const table = getProfilesTableName();
  const supabase = getSupabase();
  if (supabase) {
    const serialized = serializeProfileForSupabase(profile);
    const { data, error } = await supabase
      .from(table)
      .insert([serialized])
      .select()
      .maybeSingle();

    if (error) {
      console.error('Supabase createUser error:', error);
      if (isMissingPreviewTableError(error)) {
        console.warn(
          '[db] preview_profiles table not found in Supabase; using isolated preview storage instead of production.'
        );
      } else {
        throw new Error(error.message || 'خطا در ذخیره‌سازی اطلاعات در دیتابیس ابری');
      }
    } else if (data) {
      invalidateUsersCache(table);
      return deserializeProfileFromSupabase(data);
    }
  }

  const db = await ensureLocalDb();
  const updatedUsers = [profile, ...db.users.filter((u) => u.id !== profile.id)];
  await persistLocalDb({ ...db, users: updatedUsers });
  invalidateUsersCache(table);
  return profile;
}

export async function updateUser(
  id: string,
  updates: Partial<UserProfile>
): Promise<UserProfile | null> {
  const table = getProfilesTableName();
  const supabase = getSupabase();
  if (supabase) {
    const touchesDocs =
      updates.verification_docs !== undefined ||
      updates.amenities !== undefined ||
      updates.neighborhood_name !== undefined ||
      updates.home_description !== undefined ||
      updates.home_photos !== undefined ||
      updates.is_paused !== undefined ||
      updates.paused_at !== undefined ||
      updates.previous_hosting_status !== undefined ||
      updates.email !== undefined;

    let existingDocs: any = undefined;
    if (touchesDocs) {
      const existing = await getUserById(id);
      existingDocs = existing?.verification_docs;
    }

    const serialized = serializeProfileForSupabase(updates, existingDocs);
    const { data, error } = await supabase
      .from(table)
      .update(serialized)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (data) {
      invalidateUsersCache(table);
      return deserializeProfileFromSupabase(data);
    }

    if (!error) {
      return null;
    }
  }

  const db = await ensureLocalDb();
  const index = db.users.findIndex((u) => u.id === id);
  if (index === -1) return null;

  const current = db.users[index];
  const mergedDocs = updates.verification_docs
    ? {
        ...(current.verification_docs || {}),
        ...updates.verification_docs,
      }
    : current.verification_docs;

  const updated: UserProfile = {
    ...current,
    ...updates,
    ...(mergedDocs !== undefined ? { verification_docs: mergedDocs } : {}),
  };
  if (updates.email === '') {
    delete updated.email;
  }
  db.users[index] = updated;
  await persistLocalDb(db);
  invalidateUsersCache(table);
  return updated;
}

export async function deleteUser(id: string): Promise<boolean> {
  const profilesTable = getProfilesTableName();
  const supabase = getSupabase();
  if (supabase) {
    const requestsTable = getRequestsTableName();

    await supabase.from(profilesTable).delete().eq('id', id);

    await supabase
      .from(requestsTable)
      .delete()
      .or(`sender_id.eq.${id},receiver_id.eq.${id}`);

    await supabase
      .from(requestsTable)
      .update({ status: 'deleted', host_response_note: null })
      .or(`sender_id.eq.${id},receiver_id.eq.${id}`);
  }

  const db = await ensureLocalDb();
  const filteredUsers = db.users.filter((u) => u.id !== id);
  const filteredRequests = db.requests.filter(
    (r) => r.sender_id !== id && r.receiver_id !== id
  );
  await persistLocalDb({ users: filteredUsers, requests: filteredRequests });
  invalidateUsersCache(profilesTable);
  return true;
}

export async function clearAllUsers(): Promise<void> {
  const profilesTable = getProfilesTableName();
  const supabase = getSupabase();
  if (supabase) {
    const requestsTable = getRequestsTableName();

    await supabase.from(requestsTable).delete().neq('id', '');

    await supabase
      .from(requestsTable)
      .update({ status: 'deleted', host_response_note: null, message: '[deleted]' })
      .neq('id', '');

    await supabase.from(profilesTable).delete().neq('id', '');
  }

  await ensureLocalDb();
  await persistLocalDb({ ...DEFAULT_DB });
  invalidateUsersCache(profilesTable);
}

// ==========================================
// Hosting Request Operations
// ==========================================

export async function getAllRequests(): Promise<HostingRequest[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from(getRequestsTableName())
      .select('*')
      .neq('status', 'deleted')
      .order('created_at', { ascending: false });

    if (!error && data) {
      return (data as HostingRequest[]).filter((r) => r.status !== 'deleted');
    }
    if (error) {
      console.error('Supabase getAllRequests error:', error);
    }
  }

  const db = await ensureLocalDb();
  return db.requests.filter((r) => r.status !== 'deleted');
}

export async function getRequestById(id: string): Promise<HostingRequest | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from(getRequestsTableName())
      .select('*')
      .eq('id', id)
      .neq('status', 'deleted')
      .maybeSingle();

    if (data) {
      return data as HostingRequest;
    }
    if (!error) {
      return null;
    }
  }

  const db = await ensureLocalDb();
  return db.requests.find((r) => r.id === id && r.status !== 'deleted') || null;
}

export async function createRequest(req: HostingRequest): Promise<HostingRequest> {
  const isoCreatedAt =
    req.created_at && !isNaN(new Date(req.created_at).getTime())
      ? new Date(req.created_at).toISOString()
      : new Date().toISOString();

  const formattedReq: HostingRequest = {
    ...req,
    created_at: isoCreatedAt,
  };

  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from(getRequestsTableName())
      .insert([formattedReq])
      .select()
      .maybeSingle();

    if (!error && data) {
      const db = await ensureLocalDb();
      await persistLocalDb({
        ...db,
        requests: [data as HostingRequest, ...db.requests.filter((r) => r.id !== req.id)],
      });
      return data as HostingRequest;
    }

    if (error) {
      console.error('Supabase createRequest error:', error);
    }
  }

  const db = await ensureLocalDb();
  const updated = [formattedReq, ...db.requests.filter((r) => r.id !== req.id)];
  await persistLocalDb({ ...db, requests: updated });
  return formattedReq;
}

export async function updateRequestStatus(
  id: string,
  status: RequestStatus,
  exactAddress?: string,
  hostResponseNote?: string
): Promise<HostingRequest | null> {
  const updates: Partial<HostingRequest> = { status };
  if (exactAddress !== undefined) updates.exact_address_unlocked = exactAddress;
  if (hostResponseNote !== undefined) updates.host_response_note = hostResponseNote;

  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from(getRequestsTableName())
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (data) {
      const db = await ensureLocalDb();
      const updated = db.requests.map((r) => (r.id === id ? (data as HostingRequest) : r));
      await persistLocalDb({ ...db, requests: updated });
      return data as HostingRequest;
    }

    if (error) {
      console.error('Supabase updateRequestStatus error:', error);
    }
  }

  const db = await ensureLocalDb();
  const index = db.requests.findIndex((r) => r.id === id);
  if (index !== -1) {
    db.requests[index] = { ...db.requests[index], ...updates };
    await persistLocalDb(db);
    return db.requests[index];
  }
  return null;
}
