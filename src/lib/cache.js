// Short-lived dashboard cache.
// - Fresh entries (within ttl) are reused without another API request, so
//   switching between pages or refocusing the tab is instant.
// - Stale entries (within staleTtl) render immediately while a single
//   background request refreshes them (stale-while-revalidate).
// - Concurrent callers for the same key share one in-flight request.
// - Entries live in sessionStorage only (tab-scoped) and are cleared on
//   sign-out, so store data never lingers between sessions.
// - Realtime events and mutations invalidate the affected prefixes.

const PREFIX = 'aurvans_admin_cache_v1:';
const MEMORY = new Map();
const INFLIGHT = new Map();
let GENERATION = 0;

function readPersisted(key) {
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || typeof entry.savedAt !== 'number' || !('data' in entry)) return null;
    return entry;
  } catch {
    return null;
  }
}

function writePersisted(key, entry) {
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    /* storage unavailable or quota exceeded */
  }
}

export function peekCache(key) {
  let entry = MEMORY.get(key);
  if (!entry) {
    entry = readPersisted(key);
    if (entry) MEMORY.set(key, entry);
  }
  if (!entry) return null;
  return { data: entry.data, savedAt: entry.savedAt, age: Date.now() - entry.savedAt };
}

export function writeCache(key, data) {
  const entry = { savedAt: Date.now(), data };
  MEMORY.set(key, entry);
  writePersisted(key, entry);
  return entry;
}

/**
 * Clear one or more caches. With no argument every cached entry is removed;
 * otherwise every key starting with the given prefixes is removed.
 */
export function invalidateCache(...prefixes) {
  GENERATION += 1;
  const list = prefixes.length ? prefixes : [''];
  const matches = (key) => list.some((prefix) => key.startsWith(prefix));

  [...MEMORY.keys()].forEach((key) => { if (matches(key)) MEMORY.delete(key); });
  [...INFLIGHT.keys()].forEach((key) => { if (matches(key)) INFLIGHT.delete(key); });

  try {
    const stale = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const name = window.sessionStorage.key(i);
      if (!name?.startsWith(PREFIX)) continue;
      const key = name.slice(PREFIX.length);
      if (matches(key)) stale.push(name);
    }
    stale.forEach((name) => window.sessionStorage.removeItem(name));
  } catch {
    /* ignore */
  }
}

export async function cachedFetch(key, fetcher, { ttl = 20000, staleTtl = 600000, force = false, onBackground } = {}) {
  const cached = force ? null : peekCache(key);
  if (cached && cached.age <= ttl) return cached.data;

  const refresh = () => {
    if (!force && INFLIGHT.has(key)) return INFLIGHT.get(key);
    const generation = GENERATION;
    const request = Promise.resolve()
      .then(() => fetcher())
      .then((data) => {
        if (generation === GENERATION && data !== undefined && data !== null) writeCache(key, data);
        return data;
      });
    INFLIGHT.set(key, request);
    request
      .finally(() => { if (INFLIGHT.get(key) === request) INFLIGHT.delete(key); })
      .catch(() => { /* caller handles the rejection */ });
    return request;
  };

  if (cached && cached.age <= staleTtl) {
    refresh()
      .then((data) => { if (data !== undefined && data !== null) onBackground?.(data); })
      .catch(() => { /* keep serving the cached copy */ });
    return cached.data;
  }

  return refresh();
}
