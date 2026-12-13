export const DEFAULT_SUPABASE_URL = 'https://sjsyfinfapgypuphvmed.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqc3lmaW5mYXBneXB1cGh2bWVkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxOTMzNTQsImV4cCI6MjEwODc2OTM1NH0.DCqBiNZqinHaawGv_ZDzzQCDeQ6okiGG2YO5_u_zwF8';

function normalizeHttpUrl(raw?: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (
    !trimmed ||
    trimmed === 'undefined' ||
    trimmed === 'null' ||
    (!trimmed.startsWith('http://') && !trimmed.startsWith('https://'))
  ) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

function normalizeKey(raw?: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed.length < 20) {
    return undefined;
  }
  return trimmed;
}

export function isPreviewDeployment(): boolean {
  return process.env.VERCEL_ENV === 'preview';
}

/**
 * Returns a dedicated Preview Supabase URL if explicitly configured via
 * PREVIEW_SUPABASE_URL or a Preview-scoped NEXT_PUBLIC_SUPABASE_URL that differs
 * from the production DEFAULT_SUPABASE_URL.
 */
export function getDedicatedPreviewSupabaseUrl(): string | null {
  const explicitPreview = normalizeHttpUrl(process.env.PREVIEW_SUPABASE_URL);
  if (explicitPreview) return explicitPreview;

  const publicUrl = normalizeHttpUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (publicUrl && publicUrl !== DEFAULT_SUPABASE_URL) {
    return publicUrl;
  }
  return null;
}

export function isUsingDedicatedPreviewSupabase(): boolean {
  return isPreviewDeployment() && Boolean(getDedicatedPreviewSupabaseUrl());
}

/**
 * When running in Vercel Preview without a dedicated second Supabase project,
 * isolate all queries into separate `preview_profiles` / `preview_hosting_requests`
 * tables so Preview test data never appears in or modifies the live site.
 */
export function shouldUsePreviewTablePrefix(): boolean {
  return isPreviewDeployment() && !isUsingDedicatedPreviewSupabase();
}

export function getProfilesTableName(): string {
  return shouldUsePreviewTablePrefix() ? 'preview_profiles' : 'profiles';
}

export function getRequestsTableName(): string {
  return shouldUsePreviewTablePrefix() ? 'preview_hosting_requests' : 'hosting_requests';
}

export function getSupabaseUrl(): string {
  if (isPreviewDeployment()) {
    const dedicated = getDedicatedPreviewSupabaseUrl();
    if (dedicated) return dedicated;
    if (process.env.HAMJA_PREVIEW_DISABLE_CLOUD === 'true') return '';
  }

  return normalizeHttpUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) || DEFAULT_SUPABASE_URL;
}

export function getSupabaseAnonKey(): string {
  if (isPreviewDeployment()) {
    const previewAnon = normalizeKey(process.env.PREVIEW_SUPABASE_ANON_KEY);
    if (previewAnon) return previewAnon;
  }

  return normalizeKey(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) || DEFAULT_SUPABASE_ANON_KEY;
}

export function getSupabaseServiceRoleKey(): string | undefined {
  if (isPreviewDeployment()) {
    const previewService = normalizeKey(process.env.PREVIEW_SUPABASE_SERVICE_ROLE_KEY);
    if (previewService) return previewService;
    if (normalizeHttpUrl(process.env.PREVIEW_SUPABASE_URL)) {
      return undefined;
    }
  }

  return normalizeKey(process.env.SUPABASE_SERVICE_ROLE_KEY);
}
