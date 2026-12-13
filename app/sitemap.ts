import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';
import { getSitemapUsers } from '@/lib/db';

const BUILD_DATE = new Date('2026-12-01T00:00:00.000Z');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: BUILD_DATE,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/explore`,
      lastModified: BUILD_DATE,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/register`,
      lastModified: BUILD_DATE,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
  ];

  try {
    const users = await getSitemapUsers();
    const activeMembers = users
      .filter((u) => !u.is_paused && u.id)
      .slice(0, 200)
      .map((u) => ({
        url: `${siteUrl}/members/${encodeURIComponent(u.id)}`,
        lastModified: u.created_at ? new Date(u.created_at) : BUILD_DATE,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }));

    return [...staticRoutes, ...activeMembers];
  } catch {
    return staticRoutes;
  }
}
