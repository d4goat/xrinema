export type LoadingVariant = "shimmer" | "pulse" | "film";

export type TmdbImageSizeKey =
  | "thumb"
  | "profile"
  | "card"
  | "poster"
  | "backdrop"
  | "original";

export const TMDB_IMAGE_SIZES: Record<TmdbImageSizeKey, string> = {
  thumb: "w92",
  profile: "w185",
  card: "w342",
  poster: "w500",
  backdrop: "w1280",
  original: "original",
};

export interface LoadingConfig {
  /** Active skeleton surface variant across the app. Edit this to swap look globally. */
  variant: LoadingVariant;
  /** Default skeleton counts matching real layout density. */
  counts: {
    desktopPosters: number;
    castCards: number;
    creditsRows: number;
    filmographyPosters: number;
  };
  /** Opacity crossfade duration (ms) when swapping skeleton/placeholder to content. */
  crossfadeMs: number;
  /** TMDB CDN base URL and size mapping. */
  imageBaseUrl: string;
  imageSizes: Record<TmdbImageSizeKey, string>;
}

export const loadingConfig: LoadingConfig = {
  variant: "shimmer",
  counts: {
    desktopPosters: 6,
    castCards: 6,
    creditsRows: 8,
    filmographyPosters: 12,
  },
  crossfadeMs: 280,
  imageBaseUrl: "https://image.tmdb.org/t/p",
  imageSizes: TMDB_IMAGE_SIZES,
};

export function resolveTmdbImageUrl(
  path: string | null | undefined,
  size: TmdbImageSizeKey | string = "card"
): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const isLocalAsset =
    path === "/hero.png" || path === "/blank.png" || path === "/movie.jpg";
  if (isLocalAsset) return path;
  const resolvedSize = loadingConfig.imageSizes[size as TmdbImageSizeKey] ?? size;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${loadingConfig.imageBaseUrl}/${resolvedSize}${normalized}`;
}
