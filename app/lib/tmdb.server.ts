const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const TTL_LIST = 5 * 60_000;
const TTL_DETAIL = 15 * 60_000;
const CACHE_MAX = 300;

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const serverCache = new Map<string, CacheEntry>();

function stableKey(path: string, params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return `${path}?${JSON.stringify(entries)}`;
}

export async function tmdbServerGet<T>(
  tmdbPath: string,
  params: Record<string, string | number | undefined> = {},
  ttlMs: number = TTL_DETAIL
): Promise<T | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return null;

  const key = stableKey(tmdbPath, params);
  const cached = serverCache.get(key);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached.data as T;
  }
  if (cached) serverCache.delete(key);

  const search = new URLSearchParams({ api_key: apiKey });
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") search.set(k, String(v));
  }

  try {
    const res = await fetch(`${TMDB_BASE_URL}${tmdbPath}?${search.toString()}`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    if (serverCache.size >= CACHE_MAX) {
      const oldest = serverCache.keys().next().value;
      if (oldest !== undefined) serverCache.delete(oldest);
    }
    serverCache.set(key, { data, expiresAt: Date.now() + ttlMs });
    return data;
  } catch {
    return null;
  }
}

export const TMDB_SSR_TTL = {
  list: TTL_LIST,
  detail: TTL_DETAIL,
} as const;

export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto || url.protocol.replace(":", "") || "https";
    return `${proto}://${forwardedHost}`;
  }
  return url.origin;
}
