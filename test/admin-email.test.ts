import { describe, it, expect, afterEach } from 'vitest';
import {
  computeUserProfileDiffs,
  escapeHtml,
  getAdminNotificationEmail,
  parseDataUrlAttachment,
} from '@/lib/admin-email';
import { UserProfile } from '@/types/database';

const baseUser: UserProfile = {
  id: 'user-1',
  full_name: 'سارا محمدی',
  username: 'sara_m',
  phone: '09123456789',
  city: 'تهران',
  role: 'both',
  hosting_status: 'ready_for_hosting',
  amenities: ['اینترنت پرسرعت Wi-Fi'],
  verification_status: 'unverified',
  is_identity_verified: false,
  member_since_year: '۱۴۰۵',
  response_rate_percent: 100,
  hosting_count: 0,
};

describe('Admin email notification helpers', () => {
  const originalAdminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;

  afterEach(() => {
    if (originalAdminEmail === undefined) {
      delete process.env.ADMIN_NOTIFICATION_EMAIL;
    } else {
      process.env.ADMIN_NOTIFICATION_EMAIL = originalAdminEmail;
    }
  });

  it('defaults admin notification email to hambamclub@gmail.com', () => {
    delete process.env.ADMIN_NOTIFICATION_EMAIL;
    expect(getAdminNotificationEmail()).toBe('hambamclub@gmail.com');

    process.env.ADMIN_NOTIFICATION_EMAIL = 'custom@example.com';
    expect(getAdminNotificationEmail()).toBe('custom@example.com');
  });

  it('computes human-readable Persian diffs only for changed profile fields', () => {
    const updated: UserProfile = {
      ...baseUser,
      city: 'شیراز',
      hosting_status: 'traveling',
      amenities: ['اینترنت پرسرعت Wi-Fi', 'آشپزخانه'],
      is_paused: true,
      avatar_url: 'data:image/png;base64,iVBORw0KGgo=',
      last_active: '۲ دقیقه پیش',
    };

    const diffs = computeUserProfileDiffs(baseUser, updated, {
      city: 'شیراز',
      hosting_status: 'traveling',
      amenities: ['اینترنت پرسرعت Wi-Fi', 'آشپزخانه'],
      is_paused: true,
      avatar_url: 'data:image/png;base64,iVBORw0KGgo=',
      last_active: '۲ دقیقه پیش',
    });

    const fields = diffs.map((d) => d.field);
    expect(fields).toEqual(['city', 'avatar_url', 'hosting_status', 'amenities', 'is_paused']);
    expect(fields).not.toContain('last_active');

    const cityDiff = diffs.find((d) => d.field === 'city');
    expect(cityDiff?.before).toBe('تهران');
    expect(cityDiff?.after).toBe('شیراز');

    const avatarDiff = diffs.find((d) => d.field === 'avatar_url');
    expect(avatarDiff?.after).toBe('تصویر جدید بارگذاری شد');
  });

  it('returns empty diffs when no tracked field changed', () => {
    const diffs = computeUserProfileDiffs(baseUser, { ...baseUser, last_active: 'الان' }, {
      last_active: 'الان',
    });
    expect(diffs).toEqual([]);
  });

  it('parses valid base64 image data URLs into attachments and rejects invalid strings', () => {
    const sampleDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const attachment = parseDataUrlAttachment(sampleDataUrl, 'national-card');
    expect(attachment).not.toBeNull();
    expect(attachment?.filename).toBe('national-card.png');
    expect(attachment?.contentType).toBe('image/png');
    expect(attachment?.content.length).toBeGreaterThan(0);

    expect(parseDataUrlAttachment('https://example.com/card.jpg', 'national-card')).toBeNull();
    expect(parseDataUrlAttachment(undefined, 'national-card')).toBeNull();
  });

  it('escapes HTML special characters safely', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });
});
