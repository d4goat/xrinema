import * as React from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Play } from "lucide-react";
import {
  useMoviesTopRated,
  usePopularMovies,
  useUpcomingMovie,
} from "~/api/tmdb";
import { HoverPreview } from "~/components/editorial/HoverPreview";
import { TrailerModal } from "~/components/editorial/TrailerModal";
import {
  EditorialHeroSkeleton,
  EmptyState,
  ErrorState,
  HorizontalStageSkeleton,
  RankedListSkeleton,
  SkeletonGroup,
  StaggeredGridSkeleton,
  TmdbImage,
} from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { useSplitReveal } from "~/hooks/useSplitReveal";
import {
  formatEditorialDate,
  formatRating,
  formatRelativeDays,
  formatRuntime,
  formatYear,
  getReleaseMonthBucket,
} from "~/lib/format";
import { isMobileViewport } from "~/lib/motion";
import type { Movie } from "~/types/movie";

export interface WelcomeProps {
  initialPopular?: Movie[];
  initialTopRated?: Movie[];
  initialUpcoming?: Movie[];
}

export default function Home({
  initialPopular,
  initialTopRated,
  initialUpcoming,
}: WelcomeProps = {}) {
  const {
    data: popularMovies,
    isLoading: isLoadingPopular,
    isError: isErrorPopular,
    isFetching: isFetchingPopular,
    refetch: refetchPopular,
  } = usePopularMovies(initialPopular);

  const {
    data: topRatedMovies,
    isLoading: isLoadingTop,
    isError: isErrorTop,
    isFetching: isFetchingTop,
    refetch: refetchTop,
  } = useMoviesTopRated(initialTopRated);

  const {
    data: upcomingMovies,
    isLoading: isLoadingUpcoming,
    isError: isErrorUpcoming,
    isFetching: isFetchingUpcoming,
    refetch: refetchUpcoming,
  } = useUpcomingMovie(initialUpcoming);

  const { reducedMotion, refreshScrollTrigger } = useMotion();

  const heroPool = React.useMemo<Movie[]>(
    () => (Array.isArray(popularMovies) ? popularMovies.slice(0, 5) : []),
    [popularMovies]
  );
  const heroThumbnails = React.useMemo<Movie[]>(
    () => (Array.isArray(popularMovies) ? popularMovies.slice(1, 5) : []),
    [popularMovies]
  );
  const trendingList = React.useMemo<Movie[]>(
    () => (Array.isArray(popularMovies) ? popularMovies.slice(0, 10) : []),
    [popularMovies]
  );
  const canonList = React.useMemo<Movie[]>(
    () => (Array.isArray(topRatedMovies) ? topRatedMovies.slice(0, 12) : []),
    [topRatedMovies]
  );

  const upcomingGroups = React.useMemo(() => {
    if (!Array.isArray(upcomingMovies) || upcomingMovies.length === 0) return [];
    const sorted = [...upcomingMovies].sort((a, b) =>
      (a.release_date || "9999").localeCompare(b.release_date || "9999")
    );
    const map = new Map<string, { key: string; label: string; movies: Movie[] }>();
    for (const item of sorted) {
      const bucket = getReleaseMonthBucket(item.release_date);
      const existing = map.get(bucket.key);
      if (existing) {
        existing.movies.push(item);
      } else {
        map.set(bucket.key, {
          key: bucket.key,
          label: bucket.label,
          movies: [item],
        });
      }
    }
    return Array.from(map.values());
  }, [upcomingMovies]);

  const [heroIndex, setHeroIndex] = React.useState(0);
  const [trailerOpen, setTrailerOpen] = React.useState(false);
  const [activeTrendingIdx, setActiveTrendingIdx] = React.useState(0);
  const [canonHover, setCanonHover] = React.useState<{
    movie: Movie | null;
    pos: { x: number; y: number } | null;
  }>({ movie: null, pos: null });

  const activeHeroMovie = heroPool[heroIndex] ?? heroPool[0];

  const pageScopeRef = React.useRef<HTMLDivElement | null>(null);
  const heroPinRef = React.useRef<HTMLElement | null>(null);
  const heroInnerRef = React.useRef<HTMLDivElement | null>(null);
  const heroBgRef = React.useRef<HTMLDivElement | null>(null);
  const heroScrimRef = React.useRef<HTMLDivElement | null>(null);
  const heroTitleRef = React.useRef<HTMLHeadingElement | null>(null);

  const trendingStageRef = React.useRef<HTMLElement | null>(null);
  const trendingTrackRef = React.useRef<HTMLDivElement | null>(null);

  const topRatedRef = React.useRef<HTMLElement | null>(null);
  const upcomingRef = React.useRef<HTMLElement | null>(null);

  useSplitReveal(heroTitleRef, {
    type: "lines",
    trigger: "intro",
    enabled: Boolean(activeHeroMovie),
    resetKey: activeHeroMovie?.id,
  });

  React.useEffect(() => {
    if (!isLoadingPopular && !isLoadingTop && !isLoadingUpcoming) {
      refreshScrollTrigger();
    }
  }, [
    isLoadingPopular,
    isLoadingTop,
    isLoadingUpcoming,
    popularMovies,
    topRatedMovies,
    upcomingMovies,
    refreshScrollTrigger,
  ]);

  // Pinned Hero scale/dim + Backdrop parallax + Pinned Horizontal Trending + Stacked TopRated -> Upcoming overlap
  useGSAP(
    () => {
      if (typeof window === "undefined" || reducedMotion || isMobileViewport()) {
        return;
      }

      gsap.registerPlugin(ScrollTrigger);

      const heroEl = heroPinRef.current;
      const heroInner = heroInnerRef.current;
      const heroBg = heroBgRef.current;
      const heroScrim = heroScrimRef.current;

      if (heroEl && heroInner && activeHeroMovie) {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: heroEl,
            start: "top top",
            end: "bottom top",
            pin: true,
            pinSpacing: false,
            scrub: true,
            invalidateOnRefresh: true,
          },
        });
        tl.to(heroInner, { scale: 0.94, ease: "none" }, 0);
        if (heroBg) {
          tl.fromTo(
            heroBg,
            { yPercent: 0, scale: 1.04 },
            { yPercent: 10, scale: 1.12, ease: "none" },
            0
          );
        }
        if (heroScrim) {
          tl.to(heroScrim, { opacity: 0.72, ease: "none" }, 0);
        }
      }

      const stage = trendingStageRef.current;
      const track = trendingTrackRef.current;
      if (stage && track && trendingList.length > 0) {
        const getDist = () => Math.max(0, track.scrollWidth - stage.clientWidth + 64);
        gsap.to(track, {
          x: () => -getDist(),
          ease: "none",
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => `+=${Math.max(400, getDist())}`,
            pin: true,
            pinSpacing: true,
            anticipatePin: 1,
            scrub: 0.75,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const idx = Math.min(
                trendingList.length - 1,
                Math.max(0, Math.round(self.progress * (trendingList.length - 1)))
              );
              setActiveTrendingIdx((prev) => (prev === idx ? prev : idx));
            },
          },
        });
      }

      const topSection = topRatedRef.current;
      const upcomingSection = upcomingRef.current;
      if (
        topSection &&
        upcomingSection &&
        canonList.length > 0 &&
        upcomingGroups.length > 0
      ) {
        ScrollTrigger.create({
          trigger: topSection,
          start: "bottom bottom",
          end: "+=85%",
          pin: true,
          pinSpacing: false,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        });
      }

      if (upcomingSection && upcomingGroups.length > 0) {
        const cards = upcomingSection.querySelectorAll<HTMLElement>(
          "[data-upcoming-parallax]"
        );
        cards.forEach((card) => {
          const speed = Number(card.dataset.upcomingParallax || "0");
          if (!speed) return;
          gsap.fromTo(
            card,
            { y: speed * -1 },
            {
              y: speed,
              ease: "none",
              scrollTrigger: {
                trigger: card,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            }
          );
        });
      }
    },
    {
      scope: pageScopeRef,
      dependencies: [
        reducedMotion,
        Boolean(activeHeroMovie),
        trendingList.length,
        canonList.length,
        upcomingGroups.length,
      ],
      revertOnUpdate: true,
    }
  );

  const handleMobileTrackScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const ratio = el.scrollLeft / maxScroll;
    const nextIdx = Math.min(
      trendingList.length - 1,
      Math.max(0, Math.round(ratio * Math.max(1, trendingList.length - 1)))
    );
    setActiveTrendingIdx((prev) => (prev === nextIdx ? prev : nextIdx));
  };

  const activeTrendingMovie = trendingList[activeTrendingIdx] ?? trendingList[0];

  return (
    <div ref={pageScopeRef} className="relative w-full overflow-x-clip">
      {/* SECTION 1: HERO (100svh pinned, #1 trending movie + 4 thumbnail switchers) */}
      <section
        id="hero"
        ref={heroPinRef}
        className="relative z-10 w-full min-h-[100svh] bg-[#0A0A0A] text-[#EDEBE6] overflow-hidden"
      >
        {isLoadingPopular ? (
          <SkeletonGroup label="Synchronizing feature showcase">
            <EditorialHeroSkeleton />
          </SkeletonGroup>
        ) : isErrorPopular ? (
          <div className="editorial-container flex min-h-[100svh] items-center pt-20">
            <ErrorState
              title="Feature showcase unavailable"
              message="We could not connect to the trending slate."
              onRetry={refetchPopular}
              retrying={isFetchingPopular}
              className="max-w-lg"
            />
          </div>
        ) : !activeHeroMovie ? (
          <div className="editorial-container flex min-h-[100svh] items-center pt-20">
            <EmptyState
              title="No featured titles"
              message="Check back soon for live cinema selections."
              className="max-w-lg"
            />
          </div>
        ) : (
          <div
            ref={heroInnerRef}
            className="relative flex min-h-[100svh] flex-col justify-end pt-28 pb-10 sm:pb-14 origin-center will-change-transform"
          >
            <div
              ref={heroBgRef}
              className="pointer-events-none absolute inset-0 z-0 will-change-transform"
            >
              <TmdbImage
                key={`hero-bg-${activeHeroMovie.id}`}
                path={activeHeroMovie.backdrop_path}
                size="backdrop"
                eager
                fetchPriority="high"
                alt={`${activeHeroMovie.title} backdrop`}
                className="h-full w-full rounded-none border-0"
                imgClassName="object-cover xrinema-fade-in"
              />
              <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/45 to-[#0A0A0A]/75" />
              <div
                ref={heroScrimRef}
                aria-hidden="true"
                className="absolute inset-0 z-[3] bg-[#0A0A0A] opacity-0"
              />
            </div>

            <div className="editorial-container relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-8 space-y-5">
                <p className="font-mono-meta text-xs text-[#EDEBE6]/80 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>SLATE NO. 0{heroIndex + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatYear(activeHeroMovie.release_date)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRating(activeHeroMovie.vote_average)} RATING</span>
                  {activeHeroMovie.runtime ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatRuntime(activeHeroMovie.runtime)}</span>
                    </>
                  ) : null}
                </p>

                <h1
                  key={`hero-title-${activeHeroMovie.id}`}
                  ref={heroTitleRef}
                  data-split="lines"
                  className="font-display text-[clamp(3.25rem,10.5vw,13.5rem)] leading-[0.84] tracking-[-0.04em] text-[#EDEBE6] max-w-5xl break-words"
                >
                  {activeHeroMovie.title}
                </h1>

                {activeHeroMovie.overview ? (
                  <p className="max-w-xl text-sm sm:text-base text-[#EDEBE6]/80 line-clamp-2 leading-relaxed">
                    {activeHeroMovie.overview}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <TransitionLink
                    to={`/movie/${activeHeroMovie.id}/${encodeURIComponent(
                      activeHeroMovie.title
                    )}`}
                    transitionLabel={activeHeroMovie.title}
                    transitionBackdrop={activeHeroMovie.backdrop_path}
                    data-cursor="VIEW"
                    className="inline-flex min-h-11 items-center gap-2 rounded-xs bg-[var(--c-accent)] px-6 py-3 font-mono-meta text-xs font-medium text-[#0A0A0A] hover:brightness-110 transition"
                  >
                    <span>View film</span>
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </TransitionLink>

                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    data-cursor="PLAY"
                    className="inline-flex min-h-11 items-center gap-2 rounded-xs border border-[#EDEBE6]/35 bg-black/35 px-5 py-3 font-mono-meta text-xs text-[#EDEBE6] hover:border-[#EDEBE6] hover:bg-black/60 transition"
                  >
                    <Play className="size-3.5" aria-hidden="true" />
                    <span>Trailer</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col gap-2.5 lg:items-end">
                <div className="flex items-center gap-3">
                  <span className="font-mono-meta text-[11px] text-[#EDEBE6]/75">
                    Next in Trending
                  </span>
                  {heroIndex !== 0 && (
                    <button
                      type="button"
                      onClick={() => setHeroIndex(0)}
                      className="font-mono-meta text-[11px] text-[#EDEBE6] underline underline-offset-4 hover:text-[var(--c-accent)] transition-colors"
                    >
                      Reset #01
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 overflow-x-auto max-w-full pb-1 no-scrollbar">
                  {heroThumbnails.map((thumb, idx) => {
                    const targetIndex = idx + 1;
                    const isSelected = heroIndex === targetIndex;
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        onClick={() => setHeroIndex(targetIndex)}
                        aria-pressed={isSelected}
                        aria-label={`Switch showcase to ${thumb.title}`}
                        data-cursor="CUE"
                        className={`group relative w-20 sm:w-24 shrink-0 overflow-hidden rounded-xs border transition-all ${isSelected
                          ? "border-[#EDEBE6] opacity-100 scale-100"
                          : "border-[#EDEBE6]/25 opacity-65 hover:opacity-100 hover:border-[#EDEBE6]/65"
                          }`}
                      >
                        <TmdbImage
                          path={thumb.backdrop_path || thumb.poster_path}
                          size="card"
                          aspectRatio="16 / 9"
                          alt={thumb.title}
                          className="w-full rounded-none border-0"
                        />
                        <span className="absolute bottom-1 left-1.5 z-10 font-mono-meta text-[10px] text-[#EDEBE6] bg-black/70 px-1">
                          0{targetIndex + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {activeHeroMovie && (
        <TrailerModal
          open={trailerOpen}
          onOpenChange={setTrailerOpen}
          movieId={activeHeroMovie.id}
          movieTitle={activeHeroMovie.title}
        />
      )}

      {/* SECTION 2: PINNED FULL-BLEED HORIZONTAL TRENDING (No Embla) */}
      <section
        id="trending"
        ref={trendingStageRef}
        className="relative z-20 w-full min-h-[100svh] bg-background text-foreground border-t border-border flex flex-col justify-between overflow-hidden py-16 md:py-20 scroll-mt-18"
      >
        {/* Crossfading background backdrop behind the horizontal track */}
        {activeTrendingMovie?.backdrop_path && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 opacity-20 dark:opacity-25 transition-opacity duration-500"
          >
            <TmdbImage
              key={`trending-bg-${activeTrendingMovie.id}`}
              path={activeTrendingMovie.backdrop_path}
              size="backdrop"
              alt=""
              className="h-full w-full rounded-none border-0"
              imgClassName="object-cover scale-105 blur-[2px] xrinema-fade-in"
            />
            <div className="absolute inset-0 z-[2] bg-gradient-to-b from-background via-background/60 to-background" />
          </div>
        )}

        <div className="editorial-container relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              02 / Horizontal Reel
            </p>
            <h2 className="font-display text-[clamp(2.5rem,5.5vw,5rem)] leading-[0.86]">
              Trending Slate
            </h2>
          </div>

          <div className="font-display text-[clamp(2.5rem,5vw,4.75rem)] leading-none tabular-nums">
            <span className="text-[var(--c-accent-text)]">
              {String(activeTrendingIdx + 1).padStart(2, "0")}
            </span>
            <span className="text-muted-foreground/50">
              {" "}
              / {String(trendingList.length || 10).padStart(2, "0")}
            </span>
          </div>
        </div>

        <div className="relative z-10 my-auto py-8">
          {isLoadingPopular ? (
            <SkeletonGroup label="Fetching trending film reel">
              <HorizontalStageSkeleton />
            </SkeletonGroup>
          ) : isErrorPopular ? (
            <div className="editorial-container">
              <ErrorState
                title="Trending reel unavailable"
                message="Could not retrieve current trending films."
                onRetry={refetchPopular}
                retrying={isFetchingPopular}
              />
            </div>
          ) : trendingList.length === 0 ? (
            <div className="editorial-container">
              <EmptyState title="No trending titles" message="Trending feed is currently empty." />
            </div>
          ) : (
            <div
              ref={trendingTrackRef}
              onScroll={handleMobileTrackScroll}
              className="flex items-center gap-6 md:gap-10 px-[var(--gutter)] md:px-[18vw] overflow-x-auto md:overflow-visible snap-x snap-mandatory md:snap-none no-scrollbar will-change-transform"
            >
              {trendingList.map((movie, idx) => {
                const isFocused = idx === activeTrendingIdx;
                return (
                  <TransitionLink
                    key={movie.id}
                    to={`/movie/${movie.id}/${encodeURIComponent(movie.title)}`}
                    transitionLabel={movie.title}
                    transitionBackdrop={movie.backdrop_path}
                    data-cursor="OPEN"
                    className={`group shrink-0 w-[68vw] sm:w-[42vw] md:w-[22vw] max-w-[320px] snap-center transition-all duration-500 ${isFocused
                      ? "md:scale-[1.08] opacity-100"
                      : "md:scale-[0.86] md:opacity-65 hover:opacity-100"
                      }`}
                  >
                    <article className="space-y-3">
                      <TmdbImage
                        path={movie.poster_path}
                        size="poster"
                        aspectRatio="2 / 3"
                        eager
                        alt={movie.title}
                        className="w-full rounded-xs shadow-lg"
                        imgClassName="group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <span className="font-mono-meta text-[11px] text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="font-mono-meta text-[11px] text-muted-foreground">
                          {formatYear(movie.release_date)} · {formatRating(movie.vote_average)}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl leading-[0.9] line-clamp-2 group-hover:text-[var(--c-accent-text)] transition-colors">
                        {movie.title}
                      </h3>
                    </article>
                  </TransitionLink>
                );
              })}
            </div>
          )}
        </div>

        <div className="editorial-container relative z-10 flex items-center justify-between border-t border-border pt-4 font-mono-meta text-[11px] text-muted-foreground">
          <span className="truncate max-w-[65%]">
            {activeTrendingMovie ? activeTrendingMovie.title : "Selection"}
          </span>
          <span className="hidden md:inline">Scroll to advance reel</span>
          <span className="md:hidden">Swipe reel</span>
        </div>
      </section>

      {/* SECTION 3: TOP RATED ("THE CANON") — Typographic Ranked List */}
      <section
        id="top-rated"
        ref={topRatedRef}
        className="relative z-[25] bg-background text-foreground border-t border-border py-20 md:py-28 scroll-mt-18"
      >
        <div className="editorial-container space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
            <div className="md:col-span-8 space-y-2">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                03 / Archive Film
              </p>
              <h2 className="font-display text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.86]">
                The Canon
              </h2>
            </div>
            <p className="md:col-span-4 text-sm text-muted-foreground leading-relaxed md:text-right">
              All-time audience benchmarks sorted by critical score. Hover any row
              on desktop to inspect key art.
            </p>
          </div>

          {isLoadingTop ? (
            <SkeletonGroup label="Synchronizing top rated archive">
              <RankedListSkeleton rows={10} />
            </SkeletonGroup>
          ) : isErrorTop ? (
            <ErrorState
              title="The Canon unavailable"
              message="We could not retrieve top-rated cinema rankings."
              onRetry={refetchTop}
              retrying={isFetchingTop}
            />
          ) : canonList.length === 0 ? (
            <EmptyState
              title="Archive empty"
              message="No ranked films were returned."
            />
          ) : (
            <div
              className="divide-y divide-border border-y border-border"
              onMouseLeave={() => setCanonHover({ movie: null, pos: null })}
            >
              {canonList.map((movie, idx) => (
                <TransitionLink
                  key={movie.id}
                  to={`/movie/${movie.id}/${encodeURIComponent(movie.title)}`}
                  transitionLabel={movie.title}
                  transitionBackdrop={movie.backdrop_path}
                  data-cursor="OPEN"
                  onMouseEnter={(e) =>
                    setCanonHover({
                      movie,
                      pos: { x: e.clientX, y: e.clientY },
                    })
                  }
                  onMouseMove={(e) =>
                    setCanonHover({
                      movie,
                      pos: { x: e.clientX, y: e.clientY },
                    })
                  }
                  className="group grid grid-cols-12 items-center gap-3 sm:gap-4 px-2 sm:px-4 py-4 sm:py-5 transition-colors duration-200 md:hover:bg-foreground md:hover:text-background"
                >
                  <span className="col-span-2 md:col-span-1 font-mono-meta text-xs opacity-70">
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="col-span-7 md:col-span-8 flex items-center gap-3 min-w-0">
                    <TmdbImage
                      path={movie.poster_path}
                      size="thumb"
                      aspectRatio="2 / 3"
                      alt=""
                      className="w-10 shrink-0 rounded-xs md:hidden"
                    />
                    <span className="font-display text-[clamp(1.5rem,3.6vw,3.75rem)] leading-[0.88] tracking-tight truncate">
                      {movie.title}
                    </span>
                  </div>

                  <span className="col-span-1 md:col-span-2 font-mono-meta text-xs text-right opacity-75">
                    {formatYear(movie.release_date)}
                  </span>

                  <span className="col-span-2 md:col-span-1 font-mono-meta text-xs text-right font-medium">
                    {formatRating(movie.vote_average)}
                  </span>
                </TransitionLink>
              ))}
            </div>
          )}
        </div>

        <HoverPreview
          path={canonHover.movie?.poster_path}
          title={canonHover.movie?.title || ""}
          pointerPos={canonHover.pos}
          active={Boolean(canonHover.movie)}
        />
      </section>

      {/* SECTION 4: UPCOMING (Stacked/Overlap over Top Rated, grouped by month with sticky left & parallax staggered right) */}
      <section
        id="upcoming"
        ref={upcomingRef}
        className="relative z-30 bg-background text-foreground border-t border-border shadow-[0_-24px_60px_rgba(0,0,0,0.38)] py-20 md:py-28 scroll-mt-18"
      >
        <div className="editorial-container space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
            <div className="md:col-span-8 space-y-2">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                04 / Release Calendar
              </p>
              <h2 className="font-display text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.86]">
                Upcoming Slate
              </h2>
            </div>
            <p className="md:col-span-4 text-sm text-muted-foreground md:text-right">
              Scheduled theatrical arrivals grouped chronologically by release month.
            </p>
          </div>

          {isLoadingUpcoming ? (
            <SkeletonGroup label="Synchronizing upcoming release schedule">
              <StaggeredGridSkeleton />
            </SkeletonGroup>
          ) : isErrorUpcoming ? (
            <ErrorState
              title="Release calendar unavailable"
              message="We could not retrieve upcoming theatrical releases."
              onRetry={refetchUpcoming}
              retrying={isFetchingUpcoming}
            />
          ) : upcomingGroups.length === 0 ? (
            <EmptyState
              title="No scheduled arrivals"
              message="No upcoming releases matched this timeframe."
            />
          ) : (
            <div className="divide-y divide-border border-t border-border">
              {upcomingGroups.map((group) => (
                <div
                  key={group.key}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 py-12 lg:py-16"
                >
                  <div className="lg:col-span-4 lg:sticky lg:top-24 self-start space-y-2">
                    <h3 className="font-display text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.84]">
                      {group.label}
                    </h3>
                    <p className="font-mono-meta text-[11px] text-muted-foreground">
                      {group.movies.length}{" "}
                      {group.movies.length === 1 ? "Release" : "Releases"}
                    </p>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 items-start">
                    {group.movies.map((movie, idx) => {
                      const col = idx % 3;
                      const offsetClass =
                        col === 1
                          ? "md:mt-12"
                          : col === 2
                            ? "md:mt-6"
                            : "";
                      const parallaxDelta = col === 1 ? 26 : col === 2 ? -14 : -22;
                      return (
                        <article
                          key={movie.id}
                          data-upcoming-parallax={parallaxDelta}
                          className={offsetClass}
                        >
                          <TransitionLink
                            to={`/movie/${movie.id}/${encodeURIComponent(
                              movie.title
                            )}`}
                            transitionLabel={movie.title}
                            transitionBackdrop={movie.backdrop_path}
                            data-cursor="VIEW"
                            className="group block space-y-2.5"
                          >
                            <TmdbImage
                              path={movie.poster_path}
                              size="card"
                              aspectRatio="2 / 3"
                              alt={movie.title}
                              className="w-full rounded-xs"
                              imgClassName="group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="flex items-center justify-between gap-2 font-mono-meta text-[10px] text-muted-foreground pt-0.5">
                              <span>{formatEditorialDate(movie.release_date)}</span>
                              <span className="text-foreground/80">
                                {formatRelativeDays(movie.release_date)}
                              </span>
                            </div>
                            <h4 className="font-display text-xl sm:text-2xl leading-[0.92] group-hover:text-[var(--c-accent-text)] transition-colors">
                              {movie.title}
                            </h4>
                          </TransitionLink>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
