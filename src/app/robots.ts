import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/en', '/hi', '/bn'],
        disallow: [
          '/api/',
          '/en/admin',
          '/hi/admin',
          '/bn/admin',
          '/en/portal',
          '/hi/portal',
          '/bn/portal',
          '/en/login',
          '/hi/login',
          '/bn/login',
          '/en/signup',
          '/hi/signup',
          '/bn/signup',
          '/en/pending-approval',
          '/hi/pending-approval',
          '/bn/pending-approval'
        ]
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
