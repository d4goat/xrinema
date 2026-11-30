const CURRENCY_COMPACT_BILLIONS = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const CURRENCY_COMPACT_MILLIONS = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 0,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

let languageDisplayNames: Intl.DisplayNames | null = null;
function getLanguageDisplayNames(): Intl.DisplayNames | null {
  if (languageDisplayNames) return languageDisplayNames;
  try {
    languageDisplayNames = new Intl.DisplayNames(["en"], { type: "language" });
    return languageDisplayNames;
  } catch {
    return null;
  }
}

/**
 * Formats TMDB budget/revenue via Intl.NumberFormat compact notation ("$75M").
 * Returns "—" when amount is 0, missing, or invalid.
 */
export function formatCompactCurrency(
  amount: number | string | null | undefined
): string {
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (value == null || !Number.isFinite(value) || value <= 0) {
    return "—";
  }
  const formatter =
    value >= 1_000_000_000 ? CURRENCY_COMPACT_BILLIONS : CURRENCY_COMPACT_MILLIONS;
  return formatter.format(value);
}

/**
 * Converts an ISO 639-1 language code ("en", "ja") to full name ("English").
 */
export function formatLanguageName(code: string | null | undefined): string {
  if (!code || !code.trim()) return "—";
  const normalized = code.trim();
  try {
    const label = getLanguageDisplayNames()?.of(normalized);
    if (label && label.toLowerCase() !== normalized.toLowerCase()) {
      return label;
    }
  } catch {
    // Fallback below
  }
  return normalized.toUpperCase();
}

/**
 * Formats runtime minutes as "2h 56m".
 */
export function formatRuntime(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) {
    return "—";
  }
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function parseIsoDateUtc(dateStr: string | null | undefined): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return null;
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Formats YYYY-MM-DD as "26 Jun 2024".
 */
export function formatEditorialDate(dateStr: string | null | undefined): string {
  const dt = parseIsoDateUtc(dateStr);
  if (!dt) return "—";
  return DATE_FORMATTER.format(dt);
}

/**
 * Extracts "YYYY" from YYYY-MM-DD, returning "—" if unavailable.
 */
export function formatYear(dateStr: string | null | undefined): string {
  if (!dateStr || dateStr.length < 4) return "—";
  const year = dateStr.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "—";
}

/**
 * Computes YYYY-MM sort key and human month header (e.g., "OCT 2026").
 */
export function getReleaseMonthBucket(dateStr: string | null | undefined): {
  key: string;
  label: string;
} {
  const dt = parseIsoDateUtc(dateStr);
  if (!dt) {
    return { key: "9999-99", label: "TBA" };
  }
  const key = dateStr!.slice(0, 7);
  return {
    key,
    label: MONTH_FORMATTER.format(dt).toUpperCase(),
  };
}

/**
 * Computes relative day string ("in 12 days") from TMDB release_date.
 */
export function formatRelativeDays(dateStr: string | null | undefined): string {
  const release = parseIsoDateUtc(dateStr);
  if (!release) return "TBA";
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((release.getTime() - todayUtc) / 86_400_000);
  if (diffDays === 0) return "today";
  if (diffDays === 1) return "in 1 day";
  if (diffDays > 1) return `in ${diffDays} days`;
  if (diffDays === -1) return "1 day ago";
  return `${Math.abs(diffDays)} days ago`;
}

export function formatRating(voteAverage: number | null | undefined): string {
  if (voteAverage == null || !Number.isFinite(voteAverage) || voteAverage <= 0) {
    return "NR";
  }
  return voteAverage.toFixed(1);
}

/**
 * Builds canonical route href for TMDB movie, tv, or person item.
 */
export function buildMediaHref(item: {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
}): string {
  const label = item.title || item.name || "Untitled";
  if (item.media_type === "person") {
    return `/person/${item.id}?name=${encodeURIComponent(label)}`;
  }
  if (item.media_type === "tv") {
    return `/tv/${item.id}/${encodeURIComponent(label)}`;
  }
  return `/movie/${item.id}/${encodeURIComponent(label)}`;
}
