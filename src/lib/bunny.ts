import crypto from 'node:crypto';
import { getBunnyStatus } from './env';

export interface BunnySignedEmbed {
  ok: true;
  embedUrl: string;
  expiresAt: number;
}

export interface BunnyConfigError {
  ok: false;
  missing: string[];
}

/**
 * Generates an expiring Bunny Stream Embed View Token URL:
 * token = SHA256_HEX(SecurityKey + VideoID + ExpirationTime)
 * URL: https://player.mediadelivery.net/embed/{libraryId}/{videoId}?token=<hash>&expires=<unixSeconds>
 */
export function buildBunnySignedEmbedUrl(params: {
  libraryId: string;
  securityKey: string;
  videoId: string;
  ttlSeconds?: number;
  nowEpochSeconds?: number;
}): { embedUrl: string; token: string; expiresAt: number } {
  const ttl = params.ttlSeconds ?? 3600;
  const now = params.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
  const expiresAt = now + ttl;
  const token = crypto
    .createHash('sha256')
    .update(`${params.securityKey}${params.videoId}${expiresAt}`, 'utf8')
    .digest('hex');

  const embedUrl =
    `https://player.mediadelivery.net/embed/` +
    `${encodeURIComponent(params.libraryId)}/${encodeURIComponent(params.videoId)}` +
    `?token=${token}&expires=${expiresAt}&preload=false`;

  return { embedUrl, token, expiresAt };
}

export function getBunnyEmbedFromEnv(
  videoId: string,
  ttlSeconds = 3600
): BunnySignedEmbed | BunnyConfigError {
  const status = getBunnyStatus();
  if (!status.configured) {
    return { ok: false, missing: status.missing };
  }
  const signed = buildBunnySignedEmbedUrl({
    libraryId: process.env.BUNNY_STREAM_LIBRARY_ID ?? '',
    securityKey: process.env.BUNNY_STREAM_TOKEN_KEY ?? '',
    videoId,
    ttlSeconds
  });
  return { ok: true, embedUrl: signed.embedUrl, expiresAt: signed.expiresAt };
}
