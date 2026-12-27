import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Coaching Centre Website & Portal',
    short_name: 'Coaching',
    description: 'Academic prospectus, batch timings, attendance, fees, online tests, and parent updates.',
    start_url: '/en',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#114b36',
    lang: 'en-IN',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any'
      }
    ]
  };
}
