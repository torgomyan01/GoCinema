type CacheEntry = { mime: string; bytes: Buffer; at: number };

const cache = new Map<string, CacheEntry>();
const MAX_ENTRIES = 80;
const TTL_MS = 1000 * 60 * 60;

export function getAnnounceCache(key: string): CacheEntry | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit;
}

export function setAnnounceCache(key: string, mime: string, bytes: Buffer) {
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { mime, bytes, at: Date.now() });
}
