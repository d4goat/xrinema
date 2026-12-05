import * as React from "react";
import _ from "lodash";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { useLocation, useParams } from "react-router";
import {
  useMovieCredits,
  useMoviesDetail,
  useTvCredits,
  useTvDetail,
} from "~/api/tmdb";
import { EditorialPagination } from "~/components/editorial/EditorialPagination";
import { HoverPreview } from "~/components/editorial/HoverPreview";
import {
  CreditsLedgerSkeleton,
  EmptyState,
  ErrorState,
  SkeletonGroup,
  TmdbImage,
} from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { formatYear } from "~/lib/format";
import { buildSeoMeta } from "~/lib/seo";
import { getRequestOrigin } from "~/lib/tmdb.server";
import type { Cast } from "~/types/movie";
import type { Route } from "./+types/movie-credits";

export function loader({ params, request }: Route.LoaderArgs) {
  const origin = getRequestOrigin(request);
  const p = params as {
    movie_id?: string;
    movie_title?: string;
    tv_id?: string;
    tv_title?: string;
  };
  const isTv = Boolean(p.tv_id);
  const id = p.tv_id ?? p.movie_id ?? "";
  const rawTitle = p.tv_title ?? p.movie_title;
  const title = rawTitle ? decodeURIComponent(rawTitle) : "Credits";
  const canonicalUrl = id
    ? `${origin}/${isTv ? "tv" : "movie"}/${id}/${encodeURIComponent(title)}/cast`
    : `${origin}/`;

  return { title, canonicalUrl };
}

export function meta({ loaderData, params }: Route.MetaArgs) {
  const p = params as { tv_title?: string; movie_title?: string };
  const rawTitle = p.tv_title ?? p.movie_title;
  const title =
    loaderData?.title || (rawTitle ? decodeURIComponent(rawTitle) : "Credits");

  return buildSeoMeta({
    title: `${title} — Full Cast & Crew | XRINEMA`,
    description: `Complete cast and production crew ledger for ${title} across every department.`,
    canonicalUrl: loaderData?.canonicalUrl,
    type: "website",
  });
}

export default function MovieCredits() {
  const { movie_id, tv_id } = useParams();
  const isTv = Boolean(tv_id);
  const id = tv_id ?? movie_id ?? "";
  const loc = useLocation();
  const { refreshScrollTrigger } = useMotion();

  const movieDetailQuery = useMoviesDetail({ id: isTv ? "" : id });
  const tvDetailQuery = useTvDetail({ id: isTv ? id : "" });
  const movieCreditsQuery = useMovieCredits({ id: isTv ? "" : id });
  const tvCreditsQuery = useTvCredits({ id: isTv ? id : "" });

  const movie = isTv
    ? tvDetailQuery.data
      ? {
        title: tvDetailQuery.data.name,
        release_date: tvDetailQuery.data.first_air_date,
        backdrop_path: tvDetailQuery.data.backdrop_path,
      }
      : undefined
    : movieDetailQuery.data;
  const isLoadingMovie = isTv
    ? tvDetailQuery.isLoading
    : movieDetailQuery.isLoading;
  const isFetchingMovie = isTv
    ? tvDetailQuery.isFetching
    : movieDetailQuery.isFetching;
  const isErr = isTv ? tvDetailQuery.error : movieDetailQuery.error;
  const refetchMovie = isTv ? tvDetailQuery.refetch : movieDetailQuery.refetch;

  const credits = isTv ? tvCreditsQuery.data : movieCreditsQuery.data;
  const isLoadingCredits = isTv
    ? tvCreditsQuery.isLoading
    : movieCreditsQuery.isLoading;
  const isFetchingCredits = isTv
    ? tvCreditsQuery.isFetching
    : movieCreditsQuery.isFetching;
  const error = isTv ? tvCreditsQuery.error : movieCreditsQuery.error;
  const refetchCredits = isTv
    ? tvCreditsQuery.refetch
    : movieCreditsQuery.refetch;

  const [castPage, setCastPage] = React.useState(1);
  const CAST_PAGE_SIZE = 20;
  const castSectionRef = React.useRef<HTMLElement | null>(null);
  const [hoverPerson, setHoverPerson] = React.useState<{
    person: Cast | null;
    pos: { x: number; y: number } | null;
  }>({ person: null, pos: null });

  React.useEffect(() => {
    setCastPage(1);
  }, [id]);

  React.useEffect(() => {
    if (!isLoadingMovie && !isLoadingCredits && (movie || credits)) {
      refreshScrollTrigger();
    }
  }, [isLoadingMovie, isLoadingCredits, movie, credits, refreshScrollTrigger]);

  const groupedCrew = React.useMemo(() => {
    if (!credits?.crew) return {};
    return _.groupBy(
      credits.crew,
      (member) => member.known_for_department || "Production"
    );
  }, [credits?.crew]);

  const castList = credits?.cast ?? [];
  const totalCastPages = Math.max(1, Math.ceil(castList.length / CAST_PAGE_SIZE));
  const safeCastPage = Math.min(castPage, totalCastPages);
  const visibleCast = React.useMemo(() => {
    const start = (safeCastPage - 1) * CAST_PAGE_SIZE;
    return castList.slice(start, start + CAST_PAGE_SIZE);
  }, [castList, safeCastPage]);

  const handleCastPageChange = React.useCallback(
    (nextPage: number) => {
      setCastPage(nextPage);
      setHoverPerson({ person: null, pos: null });
      window.requestAnimationFrame(() => {
        const el = castSectionRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top < 24 || rect.top > window.innerHeight * 0.6) {
            const top = Math.max(0, window.scrollY + rect.top - 72);
            window.scrollTo({ top, behavior: "smooth" });
          }
        }
        refreshScrollTrigger();
      });
    },
    [refreshScrollTrigger]
  );

  const mainRoute = loc.pathname.replace(/\/cast$/, "");

  if (!id) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <EmptyState
          title={isTv ? "Invalid series ID" : "Invalid movie ID"}
          message={
            isTv
              ? "Select a series from Discover or Search to inspect full credits."
              : "Select a film from the home to inspect full credits."
          }
        />
      </main>
    );
  }

  if (isLoadingMovie || isLoadingCredits) {
    return (
      <main className="min-h-dvh">
        <SkeletonGroup label="Fetching cast and crew ledger">
          <CreditsLedgerSkeleton />
        </SkeletonGroup>
      </main>
    );
  }

  if (error || isErr) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <ErrorState
          title="Credits unavailable"
          message={
            isTv
              ? "We could not retrieve cast and crew details for this series."
              : "We could not retrieve cast and crew details for this film."
          }
          onRetry={() => {
            refetchMovie();
            refetchCredits();
          }}
          retrying={isFetchingMovie || isFetchingCredits}
        />
      </main>
    );
  }

  const crewEntries = Object.entries(groupedCrew);

  return (
    <main className="editorial-container pt-28 pb-24 min-h-dvh space-y-20 xrinema-fade-in">
      {/* Header Strip */}
      <header className="border-b border-border pb-8 space-y-6">
        <TransitionLink
          to={mainRoute}
          transitionLabel={movie?.title || (isTv ? "Series Detail" : "Movie Detail")}
          transitionBackdrop={movie?.backdrop_path}
          className="inline-flex min-h-11 items-center gap-2 font-mono-meta text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to {movie?.title || (isTv ? "series" : "film")}</span>
        </TransitionLink>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Full Credit Ledger · {formatYear(movie?.release_date)}
            </p>
            <h1 className="font-display text-[clamp(2.75rem,7vw,6.75rem)] leading-[0.86]">
              {movie?.title}
            </h1>
          </div>

          <div className="flex items-baseline gap-6 font-mono-meta text-xs">
            <span>
              <span className="font-display text-3xl text-[var(--c-accent-text)] mr-1.5">
                {castList.length}
              </span>
              Cast
            </span>
            <span className="text-muted-foreground">
              <span className="font-display text-3xl text-foreground mr-1.5">
                {credits?.crew?.length ?? 0}
              </span>
              Crew
            </span>
          </div>
        </div>
      </header>

      {/* Cast Index Table with Hover Portrait Preview & Pagination */}
      <section ref={castSectionRef} className="space-y-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-4xl sm:text-5xl">
            Billed Cast
          </h2>
          <span className="font-mono-meta text-[11px] text-muted-foreground hidden md:inline">
            Hover row to preview portrait
          </span>
        </div>

        {castList.length === 0 ? (
          <EmptyState
            title="No billed cast"
            message="No credited cast members were listed."
          />
        ) : (
          <>
            <div
              className="divide-y divide-border border-y border-border"
              onMouseLeave={() => setHoverPerson({ person: null, pos: null })}
            >
              {visibleCast.map((member: Cast, idx: number) => {
                const rankNumber = (safeCastPage - 1) * CAST_PAGE_SIZE + idx + 1;
                return (
                  <TransitionLink
                    key={`${member.credit_id || member.id}-${rankNumber}`}
                    to={`/person/${member.id}?name=${encodeURIComponent(member.name)}`}
                    transitionLabel={member.name}
                    data-cursor="PERSON"
                    onMouseEnter={(e) =>
                      setHoverPerson({
                        person: member,
                        pos: { x: e.clientX, y: e.clientY },
                      })
                    }
                    onMouseMove={(e) =>
                      setHoverPerson({
                        person: member,
                        pos: { x: e.clientX, y: e.clientY },
                      })
                    }
                    className="group grid grid-cols-12 items-center gap-3 sm:gap-4 px-2 sm:px-4 py-4 transition-colors md:hover:bg-foreground md:hover:text-background"
                  >
                    <span className="col-span-2 sm:col-span-1 font-mono-meta text-xs opacity-65">
                      {String(rankNumber).padStart(2, "0")}
                    </span>

                    <div className="col-span-6 sm:col-span-6 flex items-center gap-3 min-w-0">
                      <TmdbImage
                        path={member.profile_path}
                        size="thumb"
                        fallbackKind="person"
                        aspectRatio="1 / 1"
                        alt=""
                        className="w-10 shrink-0 rounded-xs md:hidden"
                      />
                      <span className="font-display text-[clamp(1.35rem,2.8vw,2.75rem)] leading-[0.9] truncate">
                        {member.name}
                      </span>
                    </div>

                    <span className="col-span-3 sm:col-span-4 text-xs sm:text-sm text-muted-foreground md:group-hover:text-background/75 truncate">
                      {member.character || "—"}
                    </span>

                    <span className="col-span-1 justify-self-end opacity-50 group-hover:opacity-100">
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </span>
                  </TransitionLink>
                );
              })}
            </div>

            <EditorialPagination
              page={safeCastPage}
              totalItems={castList.length}
              pageSize={CAST_PAGE_SIZE}
              onPageChange={handleCastPageChange}
              itemLabel="cast"
            />
          </>
        )}
      </section>

      {/* Crew Grouped by Sticky Department Labels */}
      <section className="space-y-6">
        <div className="border-b border-border pb-4">
          <h2 className="font-display text-4xl sm:text-5xl">
            Production Crew
          </h2>
        </div>

        {crewEntries.length === 0 ? (
          <EmptyState
            title="No billed crew"
            message="No department credits were listed."
          />
        ) : (
          <div
            className="divide-y divide-border"
            onMouseLeave={() => setHoverPerson({ person: null, pos: null })}
          >
            {crewEntries.map(([department, members]) => (
              <div
                key={department}
                className="grid grid-cols-1 md:grid-cols-12 gap-6 py-10 items-start"
              >
                <div className="md:col-span-4 md:sticky md:top-24 self-start space-y-1">
                  <h3 className="font-display text-3xl sm:text-4xl leading-[0.88]">
                    {department}
                  </h3>
                  <p className="font-mono-meta text-[11px] text-muted-foreground">
                    {members.length}{" "}
                    {members.length === 1 ? "Credit" : "Credits"}
                  </p>
                </div>

                <div className="md:col-span-8 divide-y divide-border border-y border-border">
                  {members.map((member: Cast, idx: number) => (
                    <TransitionLink
                      key={`${department}-${member.credit_id || member.id}-${idx}`}
                      to={`/person/${member.id}?name=${encodeURIComponent(
                        member.name
                      )}`}
                      transitionLabel={member.name}
                      data-cursor="PERSON"
                      onMouseEnter={(e) =>
                        setHoverPerson({
                          person: member,
                          pos: { x: e.clientX, y: e.clientY },
                        })
                      }
                      onMouseMove={(e) =>
                        setHoverPerson({
                          person: member,
                          pos: { x: e.clientX, y: e.clientY },
                        })
                      }
                      className="group grid grid-cols-12 items-center gap-3 px-2 py-3.5 transition-colors hover:bg-secondary/60"
                    >
                      <span className="col-span-6 text-sm sm:text-base font-medium truncate">
                        {member.name}
                      </span>
                      <span className="col-span-5 font-mono-meta text-[11px] text-muted-foreground truncate">
                        {member.job || "Crew"}
                      </span>
                      <span className="col-span-1 justify-self-end opacity-40 group-hover:opacity-100">
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </TransitionLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <HoverPreview
        path={hoverPerson.person?.profile_path}
        title={hoverPerson.person?.name || ""}
        pointerPos={hoverPerson.pos}
        active={Boolean(hoverPerson.person)}
        fallbackKind="person"
      />
    </main>
  );
}
