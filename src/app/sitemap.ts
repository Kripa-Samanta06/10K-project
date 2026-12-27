import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/env';
import { routing } from '@/i18n/routing';

const publicPaths = [
  '',
  '/courses',
  '/batches',
  '/fees',
  '/faculty',
  '/results',
  '/notices',
  '/enquire',
  '/contact',
  '/legal/privacy',
  '/legal/terms',
  '/legal/refund-policy',
  '/legal/data-request'
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of routing.locales) {
    for (const path of publicPaths) {
      entries.push({
        url: `${siteUrl}/${locale}${path}`,
        lastModified: new Date(),
        changeFrequency: path === '' || path === '/notices' || path === '/batches' ? 'weekly' : 'monthly',
        priority: path === '' ? 1 : 0.7
      });
    }
  }

  return entries;
}
