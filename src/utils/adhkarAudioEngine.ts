/**
 * Fast audio caching & prefetch engine for Adhkar & Tasbeeh playback.
 * Uses a single reusable HTMLAudioElement owned by App.tsx, backed by:
 *   1) In-memory LRU ObjectURL cache (instant <10ms replay, capped at 40 entries)
 *   2) Browser Cache API ('hisn-adhkar-fast-audio-v1') for offline & repeat speed
 *   3) Abortable background prefetching of upcoming queue items
 */

const CACHE_NAME = 'hisn-adhkar-fast-audio-v1';
const MAX_OBJECT_URLS = 40;

const objectUrlCache = new Map<string, string>();
const inFlightPrefetches = new Map<string, Promise<void>>();
let currentPrefetchController: AbortController | null = null;
let pinnedActiveUrl: string | null = null;

export interface AudioPerfMetrics {
  lastStartMs: number | null;
  lastLatencyMs: number | null;
  cacheHits: number;
  cacheMisses: number;
  prefetchCount: number;
  lastSource: string | null;
}

const perfMetrics: AudioPerfMetrics = {
  lastStartMs: null,
  lastLatencyMs: null,
  cacheHits: 0,
  cacheMisses: 0,
  prefetchCount: 0,
  lastSource: null,
};

function publishMetrics() {
  if (typeof window !== 'undefined') {
    (window as unknown as {__hisnAudioMetrics?: AudioPerfMetrics}).__hisnAudioMetrics = {
      ...perfMetrics,
    };
  }
}

export function markAudioPlayRequested(src: string): void {
  perfMetrics.lastStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  perfMetrics.lastSource = src;
  publishMetrics();
}

export function markAudioPlaybackStarted(): number | null {
  if (perfMetrics.lastStartMs === null) return null;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsed = Math.max(0, Math.round(now - perfMetrics.lastStartMs));
  perfMetrics.lastLatencyMs = elapsed;
  perfMetrics.lastStartMs = null;
  publishMetrics();
  return elapsed;
}

export function getAudioPerfMetrics(): AudioPerfMetrics {
  return {...perfMetrics};
}

function storeObjectUrl(originalUrl: string, objectUrl: string): string {
  const existing = objectUrlCache.get(originalUrl);
  if (existing) {
    // Refresh LRU position
    objectUrlCache.delete(originalUrl);
    objectUrlCache.set(originalUrl, existing);
    return existing;
  }

  objectUrlCache.set(originalUrl, objectUrl);

  // Evict oldest unpinned entries beyond cap
  while (objectUrlCache.size > MAX_OBJECT_URLS) {
    let evictedKey: string | null = null;
    for (const [k] of objectUrlCache) {
      if (k !== pinnedActiveUrl) {
        evictedKey = k;
        break;
      }
    }
    if (!evictedKey) break;
    const oldBlobUrl = objectUrlCache.get(evictedKey);
    objectUrlCache.delete(evictedKey);
    if (oldBlobUrl && oldBlobUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(oldBlobUrl);
      } catch {
        // ignore revoke failure
      }
    }
  }

  return objectUrl;
}

async function openAudioCache(): Promise<Cache | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    return await window.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

/**
 * Checks memory & Cache API for an immediately playable URL without blocking on network.
 * - If found in memory/Cache API -> returns instant blob: URL (and cacheHit=true).
 * - If not cached -> returns originalUrl immediately so streaming begins on first byte,
 *   while quietly warming the cache in the background for next playback.
 */
export async function resolveFastAudioUrl(
  originalUrl: string,
  options?: {warmInBackground?: boolean}
): Promise<{playableUrl: string; isCached: boolean}> {
  if (!originalUrl) {
    return {playableUrl: originalUrl, isCached: false};
  }

  pinnedActiveUrl = originalUrl;

  // Already a local blob/data URL
  if (originalUrl.startsWith('blob:') || originalUrl.startsWith('data:')) {
    perfMetrics.cacheHits += 1;
    publishMetrics();
    return {playableUrl: originalUrl, isCached: true};
  }

  // Local bundled static assets under /audio/ are already instant
  if (originalUrl.startsWith('/audio/')) {
    perfMetrics.cacheHits += 1;
    publishMetrics();
    return {playableUrl: originalUrl, isCached: true};
  }

  // 1. Instant in-memory ObjectURL hit
  const memHit = objectUrlCache.get(originalUrl);
  if (memHit) {
    objectUrlCache.delete(originalUrl);
    objectUrlCache.set(originalUrl, memHit);
    perfMetrics.cacheHits += 1;
    publishMetrics();
    return {playableUrl: memHit, isCached: true};
  }

  // 2. Cache API hit (fast local disk read)
  const cache = await openAudioCache();
  if (cache) {
    try {
      const matched = await cache.match(originalUrl);
      if (matched && matched.ok) {
        const blob = await matched.blob();
        if (blob.size > 0) {
          const objUrl = storeObjectUrl(originalUrl, URL.createObjectURL(blob));
          perfMetrics.cacheHits += 1;
          publishMetrics();
          return {playableUrl: objUrl, isCached: true};
        }
      }
    } catch {
      // Fall through to streaming URL
    }
  }

  // 3. Stream directly right now, warm cache in background
  perfMetrics.cacheMisses += 1;
  publishMetrics();
  if (options?.warmInBackground !== false) {
    void warmSingleAudioUrl(originalUrl);
  }
  return {playableUrl: originalUrl, isCached: false};
}

export async function isAudioUrlCached(url: string): Promise<boolean> {
  if (!url) return false;
  if (url.startsWith('/audio/') || url.startsWith('blob:')) return true;
  if (objectUrlCache.has(url)) return true;
  const cache = await openAudioCache();
  if (!cache) return false;
  try {
    const matched = await cache.match(url);
    return Boolean(matched && matched.ok);
  } catch {
    return false;
  }
}

async function warmSingleAudioUrl(url: string, signal?: AbortSignal): Promise<void> {
  if (!url || url.startsWith('/audio/') || url.startsWith('blob:') || url.startsWith('data:')) {
    return;
  }
  if (objectUrlCache.has(url)) return;
  if (inFlightPrefetches.has(url)) return inFlightPrefetches.get(url);

  const task = (async () => {
    try {
      const cache = await openAudioCache();
      if (cache) {
        const existing = await cache.match(url);
        if (existing && existing.ok) {
          const blob = await existing.blob();
          if (blob.size > 0 && !signal?.aborted) {
            storeObjectUrl(url, URL.createObjectURL(blob));
          }
          return;
        }
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }

      const res = await fetch(url, {signal, mode: 'cors'});
      if (!res.ok || signal?.aborted) return;

      const cloned = cache ? res.clone() : null;
      const blob = await res.blob();
      if (blob.size === 0 || signal?.aborted) return;

      storeObjectUrl(url, URL.createObjectURL(blob));
      perfMetrics.prefetchCount += 1;
      publishMetrics();

      if (cache && cloned) {
        await cache.put(url, cloned).catch(() => {});
      }
    } catch {
      // Abort or offline network error — gracefully ignored
    } finally {
      inFlightPrefetches.delete(url);
    }
  })();

  inFlightPrefetches.set(url, task);
  return task;
}

/**
 * Prefetches upcoming audio URLs in the background, canceling stale batches.
 */
export function prefetchAudioUrls(urls: string[], maxCount = 2): void {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  if (currentPrefetchController) {
    currentPrefetchController.abort();
  }
  const controller = new AbortController();
  currentPrefetchController = controller;

  const unique = Array.from(
    new Set(
      urls.filter(
        (u) => Boolean(u) && !u.startsWith('/audio/') && !u.startsWith('blob:') && !u.startsWith('data:')
      )
    )
  ).slice(0, maxCount);

  for (const url of unique) {
    void warmSingleAudioUrl(url, controller.signal);
  }
}

export function cancelAudioPrefetch(): void {
  if (currentPrefetchController) {
    currentPrefetchController.abort();
    currentPrefetchController = null;
  }
}
