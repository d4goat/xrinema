import * as React from "react";
import { Search as SearchIcon } from "lucide-react";
import { useSearchParams } from "react-router";
import { useMultiSearch } from "~/api/tmdb";
import { EditorialPagination } from "~/components/editorial/EditorialPagination";
import { buildMediaHref } from "~/components/editorial/SearchDialog";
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
import type { MultiSearchItem } from "~/types/movie";
import type { Route } from "./+types/search";

export function loader({ request }: Route.LoaderArgs) {
  const origin = getRequestOrigin(request);
  return {
    canonicalUrl: `${origin}/search`,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return buildSeoMeta({
    title: "Search Archive | XRINEMA",
    description: "Search movies, television series, and cast or crew people across XRINEMA.",
    canonicalUrl: loaderData?.canonicalUrl,
    noindex: true,
  });
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshScrollTrigger } = useMotion();

  const query = searchParams.get("q") || "";
  const typeParam = (searchParams.get("type") || "all") as "all" | "movie" | "tv" | "person";
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [draftQuery, setDraftQuery] = React.useState(query);
  React.useEffect(() => {
    setDraftQuery(query);
  }, [query]);

  const { data, isLoading, isError, isFetching, refetch } = useMultiSearch(query, page);

  React.useEffect(() => {
    if (!isLoading && data) {
      refreshScrollTrigger();
    }
  }, [isLoading, data, refreshScrollTrigger]);

  const results = React.useMemo<MultiSearchItem[]>(() => {
    const raw = data?.results ?? [];
    if (typeParam === "all") return raw;
    return raw.filter((item) => item.media_type === typeParam);
  }, [data?.results, typeParam]);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: draftQuery.trim() || null, page: "1" });
  };

  const totalResults = data?.total_results ?? 0;

  return (
    <main className="editorial-container pt-28 pb-24 min-h-dvh space-y-10 xrinema-fade-in">
      <header className="space-y-6 border-b border-border pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Archive Search
            </p>
            <h1 className="font-display text-[clamp(2.75rem,7vw,6.25rem)] leading-[0.86]">
              Search Film
            </h1>
          </div>

          {query && (
            <p className="font-mono-meta text-xs">
              <span className="font-display text-3xl text-[var(--c-accent-text)] mr-1.5 tabular-nums">
                {totalResults}
              </span>
              Matches
            </p>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex flex-1 items-center gap-3 rounded-xs border border-border bg-card px-4 py-2.5 focus-within:border-foreground">
            <SearchIcon className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search movies, television series, or cast & crew..."
              aria-label="Archive search query"
              className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xs bg-[var(--c-accent)] px-6 font-mono-meta text-xs font-medium text-[#0A0A0A] hover:brightness-110 transition"
          >
            Search
          </button>
        </form>

        <div
          role="group"
          aria-label="Filter results by category"
          className="inline-flex flex-wrap rounded-xs border border-border bg-card p-0.5"
        >
          {(
            [
              { key: "all", label: "All" },
              { key: "movie", label: "Movies" },
              { key: "tv", label: "TV Series" },
              { key: "person", label: "People" },
            ] as const
          ).map((tab) => {
            const active = typeParam === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => updateParams({ type: tab.key === "all" ? null : tab.key })}
                className={`min-h-9 px-3.5 rounded-xs font-mono-meta text-[11px] transition-colors ${active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {!query ? (
        <EmptyState
          title="Enter a search term"
          message="Find films, TV shows, actors, or directors from The Movie Database."
          action={
            <TransitionLink
              to="/discover"
              transitionLabel="Discover Catalog"
              className="inline-flex min-h-10 items-center rounded-xs border border-border px-4 font-mono-meta text-[11px] hover:border-foreground transition-colors"
            >
              Browse Discover Catalog
            </TransitionLink>
          }
        />
      ) : isLoading ? (
        <SkeletonGroup label="Searching archive">
          <CatalogGridSkeleton cards={8} />
        </SkeletonGroup>
      ) : isError ? (
        <ErrorState
          title="Search failed"
          message="Could not complete your search request right now."
          onRetry={refetch}
          retrying={isFetching}
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="No matching records"
          message={`No ${typeParam === "all" ? "titles or people" : typeParam} matched "${query}" on page ${page}.`}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
            {results.map((item) => {
              const title = item.title || item.name || "Untitled";
              const date = item.release_date || item.first_air_date;
              const imgPath =
                item.media_type === "person" ? item.profile_path : item.poster_path;
              return (
                <TransitionLink
                  key={`${item.media_type}-${item.id}`}
                  to={buildMediaHref(item)}
                  transitionLabel={title}
                  transitionBackdrop={
                    item.media_type === "person" ? null : item.backdrop_path
                  }
                  data-cursor="OPEN"
                  className="group block space-y-2.5"
                >
                  <TmdbImage
                    path={imgPath}
                    size="card"
                    fallbackKind={item.media_type === "person" ? "person" : "movie"}
                    aspectRatio="2 / 3"
                    alt={title}
                    className="w-full rounded-xs"
                    imgClassName="group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="flex items-center justify-between gap-2 font-mono-meta text-[10px] text-muted-foreground">
                    <span>
                      {item.media_type === "tv"
                        ? "TV Series"
                        : item.media_type === "person"
                          ? item.known_for_department || "Person"
                          : "Movie"}
                    </span>
                    <span>
                      {item.media_type === "person"
                        ? ""
                        : `${formatYear(date)} · ${formatRating(item.vote_average)}`}
                    </span>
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
            itemLabel="results"
          />
        </>
      )}
    </main>
  );
}
