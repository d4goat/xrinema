import {
  buildSeoMeta,
  buildWebsiteJsonLd,
  resolveMovieHeroOgImage,
} from "~/lib/seo";
import { getRequestOrigin, TMDB_SSR_TTL, tmdbServerGet } from "~/lib/tmdb.server";
import type { Movie, PaginatedResponse } from "~/types/movie";
import Welcome from "../dashboard";
import type { Route } from "./+types/home";

export async function loader({ request }: Route.LoaderArgs) {
  const origin = getRequestOrigin(request);
  const [popular, topRated, upcoming] = await Promise.all([
    tmdbServerGet<PaginatedResponse<Movie>>(
      "/movie/popular",
      { language: "en-US", page: 1 },
      TMDB_SSR_TTL.list
    ),
    tmdbServerGet<PaginatedResponse<Movie>>(
      "/movie/top_rated",
      { language: "en-US", page: 1 },
      TMDB_SSR_TTL.list
    ),
    tmdbServerGet<PaginatedResponse<Movie>>(
      "/movie/upcoming",
      { language: "en-US", page: 1 },
      TMDB_SSR_TTL.list
    ),
  ]);

  return {
    origin,
    canonicalUrl: `${origin}/`,
    popular: popular?.results ?? undefined,
    topRated: topRated?.results ?? undefined,
    upcoming: upcoming?.results ?? undefined,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const origin = loaderData?.origin ?? "";
  const heroMovie = loaderData?.popular?.[0];

  return buildSeoMeta({
    title: "XRINEMA — Editorial Cinema, Series & Cast Discovery",
    description:
      "Explore trending films, top-rated cinema benchmarks, upcoming theatrical releases, television series, and complete cast filmographies.",
    canonicalUrl: loaderData?.canonicalUrl,
    imageUrl: resolveMovieHeroOgImage(heroMovie),
    imageAlt: heroMovie
      ? `${heroMovie.title} backdrop`
      : "XRINEMA Editorial Film Archive",
    type: "website",
    jsonLd: origin ? buildWebsiteJsonLd(origin) : null,
  });
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <Welcome
      initialPopular={loaderData?.popular}
      initialTopRated={loaderData?.topRated}
      initialUpcoming={loaderData?.upcoming}
    />
  );
}
