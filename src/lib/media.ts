import type { Timestamp } from 'firebase/firestore';
import type { MediaType } from '../types/social';

export const BRAND_COVER_IMAGE = '/src/assets/images/wwllddd_brand_cover_1797598839239.jpg';
export const DEFAULT_AVATAR_IMAGE = '/src/assets/images/portrait_creative_director_1797598842633.jpg';

export const CURATED_MONOCHROME_MEDIA = [
  {
    id: 'atrium',
    label: 'Obsidian Atrium',
    url: '/src/assets/images/wwllddd_brand_cover_1797598839239.jpg',
    mediaType: 'image' as MediaType,
  },
  {
    id: 'street',
    label: 'Night Rain Crossing',
    url: '/src/assets/images/editorial_street_monochrome_1797598839549.jpg',
    mediaType: 'image' as MediaType,
  },
  {
    id: 'studio',
    label: 'Brutalist Light Study',
    url: '/src/assets/images/minimal_brutalist_studio_1797598842697.jpg',
    mediaType: 'image' as MediaType,
  },
  {
    id: 'motion',
    label: 'Nocturnal Avenue',
    url: '/src/assets/images/night_city_motion_reel_1797598841512.jpg',
    mediaType: 'image' as MediaType,
  },
] as const;

export function isValidMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/images/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export async function uploadMediaFile(file: File): Promise<{ url: string; mediaType: MediaType }> {
  const allowedPrefixes = ['image/', 'video/'];
  if (!allowedPrefixes.some((prefix) => file.type.startsWith(prefix))) {
    throw new Error('Select a valid image (JPG, PNG, WebP, GIF) or video (MP4, WebM, MOV) file.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Media file must be 25 MB or smaller.');
  }

  const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') ?? '';
  if (isNativeCapacitor() && !configuredBase) {
    throw new Error(
      'Direct file upload from the standalone APK requires VITE_API_BASE_URL pointing to your deployed WWLLDDD server, or you can paste an https:// media URL below.'
    );
  }

  const uploadEndpoint = configuredBase ? `${configuredBase}/api/upload` : '/api/upload';

  const res = await fetch(uploadEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  if (!res.ok) {
    let message = 'Upload failed.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }

  const payload = (await res.json()) as { url: string; mediaType: MediaType };
  const resolvedUrl =
    configuredBase && payload.url.startsWith('/') ? `${configuredBase}${payload.url}` : payload.url;
  return { url: resolvedUrl, mediaType: payload.mediaType };
}

export function formatRelativeTime(timestamp?: Timestamp | null): string {
  if (!timestamp) return 'just now';
  const date = timestamp.toDate();
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(value);
}
