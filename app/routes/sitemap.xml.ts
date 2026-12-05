import { getRequestOrigin, TMDB_SSR_TTL, tmdbServerGet } from "~/lib/tmdb.server";
import type { Movie, PaginatedResponse } from "~/types/movie";
import type { Route } from "./+types/sitemap.xml";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function loader({ request }: Route.LoaderArgs) {
  const origin = getRequestOrigin(request);

  const [popularMovies, topRatedMovies, popularTv] = await Promise.all([
    tmdbServerGet<PaginatedResponse<Movie>>("/movie/popular", { page: 1 }, TMDB_SSR_TTL.list),
    tmdbServerGet<PaginatedResponse<Movie>>("/movie/top_rated", { page: 1 }, TMDB_SSR_TTL.list),
    tmdbServerGet<PaginatedResponse<Movie & { name?: string }>>("/tv/popular", { page: 1 }, TMDB_SSR_TTL.list),
  ]);

  const urls = new Map<string, { priority: string; changefreq: string }>();
  const addUrl = (path: string, priority: string, changefreq: string) => {
    const full = `${origin}${path}`;
    if (!urls.has(full)) urls.set(full, { priority, changefreq });
  };

  addUrl("/", "1.0", "daily");
  addUrl("/discover", "0.9", "daily");
  addUrl("/discover?media=tv", "0.9", "daily");

  for (const movie of [...(popularMovies?.results ?? []), ...(topRatedMovies?.results ?? [])]) {
    if (movie.id && movie.title) {
      addUrl(`/movie/${movie.id}/${encodeURIComponent(movie.title)}`, "0.8", "weekly");
    }
  }

  for (const series of popularTv?.results ?? []) {
    const title = series.name || series.title;
    if (series.id && title) {
      addUrl(`/tv/${series.id}/${encodeURIComponent(title)}`, "0.8", "weekly");
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...Array.from(urls.entries()).map(
      ([loc, meta]) =>
        `  <url><loc>${escapeXml(loc)}</loc><changefreq>${meta.changefreq}</changefreq><priority>${meta.priority}</priority></url>`
    ),
    "</urlset>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
