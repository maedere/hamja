import fs from 'fs/promises';
import path from 'path';
import { UserProfile, HostingRequest, RequestStatus } from '@/types/database';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

import { getSupabaseUrl, getSupabaseAnonKey, getSupabaseServiceRoleKey } from '@/lib/supabase/config';
import { normalizeIranianPhone, toEnglishDigitsServer } from '@/lib/security';

const DB_FILE_PATH = path.join(process.cwd(), 'data', 'hamja_db.json');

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

// Memory cache for local file store to avoid race conditions
let memCache: LocalDatabaseSchema | null = null;

async function ensureLocalDb(): Promise<LocalDatabaseSchema> {
  if (memCache) return memCache;

  try {
    const dir = path.dirname(DB_FILE_PATH);
    await fs.mkdir(dir, { recursive: true });
    const content = await fs.readFile(DB_FILE_PATH, 'utf-8');
    memCache = JSON.parse(content) as LocalDatabaseSchema;
    if (!Array.isArray(memCache.users)) memCache.users = [];
    if (!Array.isArray(memCache.requests)) memCache.requests = [];
    return memCache;
  } catch (err: any) {
    memCache = { ...DEFAULT_DB };
    return memCache;
  }
}

async function persistLocalDb(data: LocalDatabaseSchema): Promise<void> {
  memCache = data;
  try {
    const dir = path.dirname(DB_FILE_PATH);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    // Read-only filesystem in serverless environments (Vercel)
  }
}

// ==========================================
// User / Profile Operations
// ==========================================

// Helper to serialize UserProfile for Supabase schema compatibility
// Stores home details inside verification_docs.home_details and pause state inside verification_docs.account_settings (JSONB) so Postgres doesn't reject missing columns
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
  if (copy.telegram_chat_id !== undefined) {
    touchedNotificationSettings = true;
    if (copy.telegram_chat_id) {
      notificationSettings.telegram_chat_id = copy.telegram_chat_id;
    } else {
      delete notificationSettings.telegram_chat_id;
      delete notificationSettings.telegram_username;
      delete notificationSettings.telegram_linked_at;
    }
  }
  if (copy.telegram_username !== undefined) {
    touchedNotificationSettings = true;
    if (copy.telegram_username) {
      notificationSettings.telegram_username = copy.telegram_username;
    } else {
      delete notificationSettings.telegram_username;
    }
  }
  if (copy.telegram_linked_at !== undefined) {
    touchedNotificationSettings = true;
    if (copy.telegram_linked_at) {
      notificationSettings.telegram_linked_at = copy.telegram_linked_at;
    } else {
      delete notificationSettings.telegram_linked_at;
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
  delete copy.telegram_chat_id;
  delete copy.telegram_username;
  delete copy.telegram_linked_at;

  return copy;
}

function deserializeProfileFromSupabase(raw: any): UserProfile {
  if (!raw) return raw;
  const p = { ...raw };
  if (p.verification_docs?.home_details) {
    const hd = p.verification_docs.home_details;
    if (hd.amenities && !p.amenities) p.amenities = hd.amenities;
    if (hd.neighborhood_name && !p.neighborhood_name) p.neighborhood_name = hd.neighborhood_name;
    if (hd.home_description && !p.home_description) p.home_description = hd.home_description;
    if (hd.home_photos && !p.home_photos) p.home_photos = hd.home_photos;
  }
  if (p.verification_docs?.account_settings) {
    const as = p.verification_docs.account_settings;
    if (as.is_paused !== undefined && p.is_paused === undefined) {
      p.is_paused = Boolean(as.is_paused);
    }
    if (as.paused_at !== undefined && p.paused_at === undefined) {
      p.paused_at = as.paused_at || undefined;
    }
    if (as.previous_hosting_status !== undefined && p.previous_hosting_status === undefined) {
      p.previous_hosting_status = as.previous_hosting_status;
    }
  }
  if (p.verification_docs?.notification_settings) {
    const ns = p.verification_docs.notification_settings;
    if (ns.email && !p.email) p.email = ns.email;
    if (ns.telegram_chat_id && !p.telegram_chat_id) p.telegram_chat_id = ns.telegram_chat_id;
    if (ns.telegram_username && !p.telegram_username) p.telegram_username = ns.telegram_username;
    if (ns.telegram_linked_at && !p.telegram_linked_at) p.telegram_linked_at = ns.telegram_linked_at;
  }
  return p as UserProfile;
}

export async function getAllUsers(): Promise<UserProfile[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase getAllUsers error:', error);
      // Fallback to local
    } else if (data) {
      return data.map(deserializeProfileFromSupabase);
    }
  }

  const db = await ensureLocalDb();
  return db.users;
}

export async function getUserById(id: string): Promise<UserProfile | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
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
      .from('profiles')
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
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('phone', normalized)
      .limit(1);

    if (data && data.length > 0) {
      return deserializeProfileFromSupabase(data[0]);
    }

    // Also check if legacy formatting exists in Supabase
    const { data: allData, error: allError } = await supabase
      .from('profiles')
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
  const supabase = getSupabase();
  if (supabase) {
    const serialized = serializeProfileForSupabase(profile);
    const { data, error } = await supabase
      .from('profiles')
      .insert([serialized])
      .select()
      .maybeSingle();

    if (error) {
      console.error('Supabase createUser error:', error);
      throw new Error(error.message || 'خطا در ذخیره‌سازی اطلاعات در دیتابیس ابری');
    } else if (data) {
      return deserializeProfileFromSupabase(data);
    }
  }

  const db = await ensureLocalDb();
  // Filter out any duplicate ID just in case
  const updatedUsers = [profile, ...db.users.filter((u) => u.id !== profile.id)];
  await persistLocalDb({ ...db, users: updatedUsers });
  return profile;
}

export async function updateUser(
  id: string,
  updates: Partial<UserProfile>
): Promise<UserProfile | null> {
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
      updates.email !== undefined ||
      updates.telegram_chat_id !== undefined ||
      updates.telegram_username !== undefined ||
      updates.telegram_linked_at !== undefined;

    let existingDocs: any = undefined;
    if (touchesDocs) {
      const existing = await getUserById(id);
      existingDocs = existing?.verification_docs;
    }

    const serialized = serializeProfileForSupabase(updates, existingDocs);
    const { data, error } = await supabase
      .from('profiles')
      .update(serialized)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (data) {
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
  if (updates.telegram_chat_id === '') {
    delete updated.telegram_chat_id;
    delete updated.telegram_username;
    delete updated.telegram_linked_at;
  }
  db.users[index] = updated;
  await persistLocalDb(db);
  return updated;
}

export async function deleteUser(id: string): Promise<boolean> {
  const supabase = getSupabase();
  if (supabase) {
    // 1. Delete user from profiles
    await supabase.from('profiles').delete().eq('id', id);

    // 2. Delete or soft-delete all requests involving this user
    await supabase
      .from('hosting_requests')
      .delete()
      .or(`sender_id.eq.${id},receiver_id.eq.${id}`);

    await supabase
      .from('hosting_requests')
      .update({ status: 'deleted', host_response_note: null })
      .or(`sender_id.eq.${id},receiver_id.eq.${id}`);
  }

  const db = await ensureLocalDb();
  const filteredUsers = db.users.filter((u) => u.id !== id);
  const filteredRequests = db.requests.filter(
    (r) => r.sender_id !== id && r.receiver_id !== id
  );
  await persistLocalDb({ users: filteredUsers, requests: filteredRequests });
  return true;
}

export async function clearAllUsers(): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    // 1. Try deleting hosting requests first
    await supabase.from('hosting_requests').delete().neq('id', '');

    // 2. Fallback update to clear reviews & status for any row blocked by RLS delete restriction
    await supabase
      .from('hosting_requests')
      .update({ status: 'deleted', host_response_note: null, message: '[deleted]' })
      .neq('id', '');

    // 3. Delete all profiles
    await supabase.from('profiles').delete().neq('id', '');
  }

  const db = await ensureLocalDb();
  await persistLocalDb({ users: [], requests: [] });
}

// ==========================================
// Hosting Request Operations
// ==========================================

export async function getAllRequests(): Promise<HostingRequest[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('hosting_requests')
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
      .from('hosting_requests')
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
      .from('hosting_requests')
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
      .from('hosting_requests')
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
