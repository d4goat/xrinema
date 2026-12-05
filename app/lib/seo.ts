import type { MetaDescriptor } from "react-router";
import { resolveTmdbImageUrl } from "~/components/loading/loading.config";
import type { Credits, Movie, MovieDetail, TvDetail } from "~/types/movie";
import type { Person } from "~/types/person";

const SITE_NAME = "XRINEMA";
const DEFAULT_DESCRIPTION =
  "Editorial film, television series, and cast discovery catalogue powered by The Movie Database (TMDB).";

export function truncateMetaDescription(
  text: string | null | undefined,
  fallback: string = DEFAULT_DESCRIPTION,
  maxLength = 158
): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return fallback;
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 3);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}...`;
}

export interface SeoMetaInput {
  title: string;
  description?: string | null;
  canonicalUrl?: string;
  imageUrl?: string | null;
  imageAlt?: string;
  type?: "website" | "video.movie" | "video.tv_show" | "profile";
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

export function buildSeoMeta({
  title,
  description,
  canonicalUrl,
  imageUrl,
  imageAlt,
  type = "website",
  noindex = false,
  jsonLd,
}: SeoMetaInput): MetaDescriptor[] {
  const desc = truncateMetaDescription(description);
  const resolvedImage =
    imageUrl ||
    (canonicalUrl ? `${new URL(canonicalUrl).origin}/hero.png` : null);

  const descriptors: MetaDescriptor[] = [
    { title },
    { name: "description", content: desc },
    { name: "robots", content: noindex ? "noindex, follow" : "index, follow" },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:type", content: type },
    { property: "og:title", content: title },
    { property: "og:description", content: desc },
    {
      name: "twitter:card",
      content: resolvedImage ? "summary_large_image" : "summary",
    },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: desc },
  ];

  if (canonicalUrl) {
    descriptors.push({ tagName: "link", rel: "canonical", href: canonicalUrl });
    descriptors.push({ property: "og:url", content: canonicalUrl });
  }

  if (resolvedImage) {
    descriptors.push({ property: "og:image", content: resolvedImage });
    descriptors.push({
      property: "og:image:alt",
      content: imageAlt || title,
    });
    descriptors.push({ name: "twitter:image", content: resolvedImage });
  }

  if (jsonLd) {
    descriptors.push({
      "script:ld+json": jsonLd as MetaDescriptor extends { "script:ld+json": infer T } ? T : never,
    } as MetaDescriptor);
  }

  return descriptors;
}

export function buildWebsiteJsonLd(origin: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${origin}/`,
    description: DEFAULT_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: `${origin}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildMovieJsonLd(
  movie: MovieDetail,
  credits: Credits | null | undefined,
  canonicalUrl: string
): Record<string, unknown> {
  const image =
    resolveTmdbImageUrl(movie.backdrop_path, "backdrop") ||
    resolveTmdbImageUrl(movie.poster_path, "poster");
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name: movie.title,
    url: canonicalUrl,
    description: truncateMetaDescription(movie.overview, movie.tagline || movie.title, 300),
  };
  if (image) schema.image = image;
  if (movie.release_date) schema.datePublished = movie.release_date;
  if (movie.genres?.length) schema.genre = movie.genres.map((g) => g.name);
  if (movie.vote_count > 0 && movie.vote_average > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(movie.vote_average.toFixed(1)),
      bestRating: 10,
      ratingCount: movie.vote_count,
    };
  }
  if (credits?.cast?.length) {
    schema.actor = credits.cast.slice(0, 6).map((person) => ({
      "@type": "Person",
      name: person.name,
    }));
  }
  return schema;
}

export function buildTvJsonLd(
  tv: TvDetail,
  credits: Credits | null | undefined,
  canonicalUrl: string
): Record<string, unknown> {
  const image =
    resolveTmdbImageUrl(tv.backdrop_path, "backdrop") ||
    resolveTmdbImageUrl(tv.poster_path, "poster");
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TVSeries",
    name: tv.name,
    url: canonicalUrl,
    description: truncateMetaDescription(tv.overview, tv.tagline || tv.name, 300),
  };
  if (image) schema.image = image;
  if (tv.first_air_date) schema.datePublished = tv.first_air_date;
  if (tv.number_of_seasons) schema.numberOfSeasons = tv.number_of_seasons;
  if (tv.number_of_episodes) schema.numberOfEpisodes = tv.number_of_episodes;
  if (tv.genres?.length) schema.genre = tv.genres.map((g) => g.name);
  if (tv.vote_count > 0 && tv.vote_average > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(tv.vote_average.toFixed(1)),
      bestRating: 10,
      ratingCount: tv.vote_count,
    };
  }
  if (credits?.cast?.length) {
    schema.actor = credits.cast.slice(0, 6).map((person) => ({
      "@type": "Person",
      name: person.name,
    }));
  }
  return schema;
}

export function buildPersonJsonLd(
  person: Person,
  canonicalUrl: string
): Record<string, unknown> {
  const image = resolveTmdbImageUrl(person.profile_path, "poster");
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: person.name,
    url: canonicalUrl,
    description: truncateMetaDescription(
      person.biography,
      `${person.name} (${person.known_for_department || "Filmography"})`,
      300
    ),
  };
  if (image) schema.image = image;
  if (person.birthday) schema.birthDate = person.birthday;
  if (person.known_for_department) schema.jobTitle = person.known_for_department;
  return schema;
}

export function resolveMovieHeroOgImage(movie: Movie | MovieDetail | null | undefined): string | null {
  if (!movie) return null;
  return (
    resolveTmdbImageUrl(movie.backdrop_path, "backdrop") ||
    resolveTmdbImageUrl(movie.poster_path, "poster")
  );
}
