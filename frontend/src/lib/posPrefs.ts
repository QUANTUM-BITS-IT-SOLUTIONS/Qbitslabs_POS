// POS discovery preferences — favorites, recent and frequently sold products.
// Persisted per-device in localStorage; lightweight and offline-safe.

const FAV_KEY = 'pos.favorites';
const RECENT_KEY = 'pos.recent'; // productId -> { count, lastAt }
const MAX_RECENT = 30;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / unavailable — ignore */
  }
}

export function getFavorites(): string[] {
  return read<string[]>(FAV_KEY, []);
}

export function toggleFavorite(productId: string): boolean {
  const favs = getFavorites();
  const has = favs.includes(productId);
  write(FAV_KEY, has ? favs.filter((id) => id !== productId) : [...favs, productId]);
  return !has;
}

export function isFavorite(productId: string): boolean {
  return getFavorites().includes(productId);
}

interface RecentEntry {
  count: number;
  lastAt: number;
}

/** Record a product as sold/added to a bill. */
export function recordRecent(productId: string) {
  const map = read<Record<string, RecentEntry>>(RECENT_KEY, {});
  const prev = map[productId];
  map[productId] = { count: (prev?.count ?? 0) + 1, lastAt: Date.now() };
  // Keep the map bounded: drop oldest entries beyond MAX_RECENT.
  const ids = Object.keys(map);
  if (ids.length > MAX_RECENT) {
    ids
      .sort((a, b) => map[a].lastAt - map[b].lastAt)
      .slice(0, ids.length - MAX_RECENT)
      .forEach((id) => delete map[id]);
  }
  write(RECENT_KEY, map);
}

/** Recently sold product ids, most recent first. */
export function getRecentIds(): string[] {
  const map = read<Record<string, RecentEntry>>(RECENT_KEY, {});
  return Object.keys(map).sort((a, b) => map[b].lastAt - map[a].lastAt);
}

/** Frequently sold product ids, highest count first. */
export function getFrequentIds(): string[] {
  const map = read<Record<string, RecentEntry>>(RECENT_KEY, {});
  return Object.keys(map).sort((a, b) => map[b].count - map[a].count);
}
