import * as React from "react";
import { X } from "lucide-react";
import { useSearchParams } from "react-router";
import { useDiscoverMedia, useGenres } from "~/api/tmdb";
import { EditorialPagination } from "~/components/editorial/EditorialPagination";
import {
  CatalogGridSkeleton,
  EmptyState,
  ErrorState,
  SkeletonGroup,
  TmdbImage,
} from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { formatRating, formatYear } from "~/lib/format";
import { buildSeoMeta } from "~/lib/seo";
import { getRequestOrigin } from "~/lib/tmdb.server";
import type { Route } from "./+types/discover";

export function loader({ request }: Route.LoaderArgs) {
  const origin = getRequestOrigin(request);
  const url = new URL(request.url);
  const media = url.searchParams.get("media") === "tv" ? "tv" : "movie";
  return {
    media,
    canonicalUrl:
      media === "tv" ? `${origin}/discover?media=tv` : `${origin}/discover`,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const isTv = loaderData?.media === "tv";
  return buildSeoMeta({
    title: isTv ? "Discover TV Series | XRINEMA" : "Discover Movies | XRINEMA",
    description: isTv
      ? "Browse and filter broadcast and streaming television series by genre, year, and rating."
      : "Browse and filter movies by genre, release year, keyword, and critical rating.",
    canonicalUrl: loaderData?.canonicalUrl,
    type: "website",
  });
}

export default function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshScrollTrigger } = useMotion();

  const media = (searchParams.get("media") === "tv" ? "tv" : "movie") as "movie" | "tv";
  const genre = searchParams.get("genre") || "";
  const year = searchParams.get("year") || "";
  const sortBy = searchParams.get("sort") || "popularity.desc";
  const keyword = searchParams.get("keyword") || "";
  const keywordName = searchParams.get("keywordName") || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [yearDraft, setYearDraft] = React.useState(year);
  React.useEffect(() => {
    setYearDraft(year);
  }, [year]);

  const { data: genres } = useGenres(media);
  const { data, isLoading, isError, isFetching, refetch } = useDiscoverMedia(media, {
    page,
    sortBy,
    genre: genre || undefined,
    year: year || undefined,
    keyword: keyword || undefined,
  });

  React.useEffect(() => {
    if (!isLoading && data) {
      refreshScrollTrigger();
    }
  }, [isLoading, data, refreshScrollTrigger]);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const results = data?.results ?? [];
  const totalResults = data?.total_results ?? 0;

  return (
    <main className="editorial-container pt-28 pb-24 min-h-dvh space-y-10 xrinema-fade-in">
      <header className="space-y-6 border-b border-border pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Catalog Explorer
            </p>
            <h1 className="font-display text-[clamp(2.75rem,7vw,6.25rem)] leading-[0.86]">
              Discover
            </h1>
          </div>

          <p className="font-mono-meta text-xs">
            <span className="font-display text-3xl text-[var(--c-accent-text)] mr-1.5 tabular-nums">
              {totalResults}
            </span>
            Showed Titles
          </p>
        </div>

        {/* Top control row: Media switch + Sort segmented control + Year input */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Medium selection"
            className="inline-flex rounded-xs border border-border bg-card p-0.5"
          >
            {(
              [
                { key: "movie", label: "Movies" },
                { key: "tv", label: "TV Series" },
              ] as const
            ).map((opt) => {
              const active = media === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateParams({
                      media: opt.key,
                      genre: null,
                      page: "1",
                    })
                  }
                  className={`min-h-9 px-3.5 rounded-xs font-mono-meta text-[11px] transition-colors ${active
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Sort order"
            className="inline-flex flex-wrap rounded-xs border border-border bg-card p-0.5"
          >
            {(
              [
                { key: "popularity.desc", label: "Popular" },
                { key: "vote_average.desc", label: "Top Rated" },
                {
                  key:
                    media === "movie"
                      ? "primary_release_date.desc"
                      : "first_air_date.desc",
                  label: "Newest",
                },
              ] as const
            ).map((opt) => {
              const active = sortBy === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateParams({ sort: opt.key, page: "1" })}
                  className={`min-h-9 px-3 rounded-xs font-mono-meta text-[11px] transition-colors ${active
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleanYear = yearDraft.replace(/\D/g, "").slice(0, 4);
              updateParams({ year: cleanYear || null, page: "1" });
            }}
            className="inline-flex items-center gap-2"
          >
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={yearDraft}
              onChange={(e) => setYearDraft(e.target.value)}
              placeholder="Year"
              aria-label="Release year filter"
              className="h-10 w-24 rounded-xs border border-border bg-card px-3 font-mono-meta text-[11px] outline-none focus:border-foreground"
            />
            {year && (
              <button
                type="button"
                onClick={() => updateParams({ year: null, page: "1" })}
                className="min-h-10 px-2.5 rounded-xs border border-border font-mono-meta text-[10px] text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            )}
          </form>

          {keyword && (
            <button
              type="button"
              onClick={() =>
                updateParams({ keyword: null, keywordName: null, page: "1" })
              }
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-foreground px-3 font-mono-meta text-[11px]"
            >
              <span>Tag: {keywordName || `#${keyword}`}</span>
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Outlined Genre Filter Bar */}
        {genres && genres.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!genre}
              onClick={() => updateParams({ genre: null, page: "1" })}
              className={`min-h-9 rounded-xs border px-3 font-mono-meta text-[11px] transition-colors ${!genre
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:text-foreground"
                }`}
            >
              All Genres
            </button>
            {genres.map((g) => {
              const active = genre === String(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateParams({
                      genre: active ? null : String(g.id),
                      page: "1",
                    })
                  }
                  className={`min-h-9 rounded-xs border px-3 font-mono-meta text-[11px] transition-colors ${active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {isLoading ? (
        <SkeletonGroup label="Fetching catalog titles">
          <CatalogGridSkeleton cards={12} />
        </SkeletonGroup>
      ) : isError ? (
        <ErrorState
          title="Discover catalog unavailable"
          message="Could not retrieve filtered titles right now."
          onRetry={refetch}
          retrying={isFetching}
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="No matching titles"
          message="Adjust genre, year, or keyword filters to explore other titles."
          action={
            <button
              type="button"
              onClick={() =>
                setSearchParams(new URLSearchParams({ media }))
              }
              className="inline-flex min-h-10 items-center rounded-xs border border-border px-4 font-mono-meta text-[11px] hover:border-foreground"
            >
              Reset all filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
            {results.map((item) => {
              const title = item.title || item.name || "Untitled";
              const date = item.release_date || item.first_air_date;
              const href =
                media === "tv"
                  ? `/tv/${item.id}/${encodeURIComponent(title)}`
                  : `/movie/${item.id}/${encodeURIComponent(title)}`;
              return (
                <TransitionLink
                  key={item.id}
                  to={href}
                  transitionLabel={title}
                  transitionBackdrop={item.backdrop_path}
                  data-cursor="OPEN"
                  className="group block space-y-2.5"
                >
                  <TmdbImage
                    path={item.poster_path}
                    size="card"
                    aspectRatio="2 / 3"
                    alt={title}
                    className="w-full rounded-xs"
                    imgClassName="group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="flex items-center justify-between gap-2 font-mono-meta text-[10px] text-muted-foreground">
                    <span>{formatYear(date)}</span>
                    <span>{formatRating(item.vote_average)}</span>
                  </div>
                  <h2 className="font-display text-2xl leading-[0.9] group-hover:text-[var(--c-accent-text)] transition-colors">
                    {title}
                  </h2>
                </TransitionLink>
              );
            })}
          </div>

          <EditorialPagination
            page={page}
            totalItems={Math.min(totalResults, 10000)}
            pageSize={20}
            onPageChange={(nextPage) => {
              updateParams({ page: String(nextPage) });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            itemLabel="titles"
          />
        </>
      )}
    </main>
  );
}
