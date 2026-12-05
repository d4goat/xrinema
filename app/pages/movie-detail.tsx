import * as React from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, ArrowRight, ArrowUpRight, Play } from "lucide-react";
import { useParams } from "react-router";
import {
  useCollection,
  useMediaRecommendations,
  useMovieCredits,
  useMovieKeywords,
  useMoviesDetail,
  useMoviesSimilar,
  useMovieTrailer,
} from "~/api/tmdb";
import { MediaGalleryStrip } from "~/components/editorial/MediaGalleryStrip";
import { TrailerModal } from "~/components/editorial/TrailerModal";
import { WatchProvidersStrip } from "~/components/editorial/WatchProvidersStrip";
import {
  CastCardSkeleton,
  EmptyState,
  ErrorState,
  InlineLoader,
  loadingConfig,
  MovieDetailEditorialSkeleton,
  PosterSkeleton,
  SkeletonGroup,
  TmdbImage,
} from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { usePageTransition } from "~/components/motion/TransitionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { useParallax } from "~/hooks/useParallax";
import { useSplitReveal } from "~/hooks/useSplitReveal";
import { resolveTmdbImageUrl } from "~/components/loading/loading.config";
import {
  formatCompactCurrency,
  formatEditorialDate,
  formatLanguageName,
  formatRating,
  formatRuntime,
  formatYear,
} from "~/lib/format";
import { isMobileViewport, MOTION_DURATION, MOTION_EASE } from "~/lib/motion";
import { buildMovieJsonLd, buildSeoMeta } from "~/lib/seo";
import { getRequestOrigin, TMDB_SSR_TTL, tmdbServerGet } from "~/lib/tmdb.server";
import type { Cast, Credits, MovieDetail as MovieDetailType } from "~/types/movie";
import type { Route } from "./+types/movie-detail";

export async function loader({ params, request }: Route.LoaderArgs) {
  const id = params.movie_id ?? "";
  const origin = getRequestOrigin(request);
  const rawTitle = params.movie_title
    ? decodeURIComponent(params.movie_title)
    : "Movie";

  const [movie, keywords, credits] = await Promise.all([
    id ? tmdbServerGet<MovieDetailType>(`/movie/${id}`, { language: "en-US" }, TMDB_SSR_TTL.detail) : null,
    id
      ? tmdbServerGet<{ id: number; keywords: Array<{ id: number; name: string }> }>(
          `/movie/${id}/keywords`,
          {},
          TMDB_SSR_TTL.detail
        )
      : null,
    id ? tmdbServerGet<Credits>(`/movie/${id}/credits`, { language: "en-US" }, TMDB_SSR_TTL.detail) : null,
  ]);

  const canonicalTitle = movie?.title || rawTitle;
  const canonicalUrl = id
    ? `${origin}/movie/${id}/${encodeURIComponent(canonicalTitle)}`
    : `${origin}/`;

  return {
    canonicalUrl,
    movie: movie ?? undefined,
    keywords: keywords ?? undefined,
    credits: credits ?? undefined,
  };
}

export function meta({ loaderData, params }: Route.MetaArgs) {
  const fallbackTitle = params.movie_title
    ? decodeURIComponent(params.movie_title)
    : "Movie Detail";
  const movie = loaderData?.movie;
  const title = movie?.title || fallbackTitle;
  const year = formatYear(movie?.release_date);
  const fullTitle = year !== "—" ? `${title} (${year}) | XRINEMA` : `${title} | XRINEMA`;
  const imageUrl =
    resolveTmdbImageUrl(movie?.backdrop_path, "backdrop") ||
    resolveTmdbImageUrl(movie?.poster_path, "poster");
  const canonicalUrl = loaderData?.canonicalUrl;

  return buildSeoMeta({
    title: fullTitle,
    description:
      movie?.overview ||
      movie?.tagline ||
      `Explore ${title} synopsis, cast, runtime, streaming providers, and related films on XRINEMA.`,
    canonicalUrl,
    imageUrl,
    imageAlt: `${title} backdrop`,
    type: "video.movie",
    jsonLd:
      movie && canonicalUrl
        ? buildMovieJsonLd(movie, loaderData?.credits, canonicalUrl)
        : null,
  });
}

export default function MovieDetail({
  loaderData,
}: Partial<Route.ComponentProps> = {}) {
  const { movie_id } = useParams();
  const id = movie_id ?? "";
  const numericId = Number(id);
  const initialMovie =
    loaderData?.movie && loaderData.movie.id === numericId
      ? loaderData.movie
      : undefined;
  const initialKeywords =
    loaderData?.keywords && loaderData.keywords.id === numericId
      ? loaderData.keywords
      : undefined;
  const initialCredits =
    loaderData?.credits && loaderData.credits.id === numericId
      ? loaderData.credits
      : undefined;
  const [simMode, setSimMode] = React.useState<"recommendations" | "similar">(
    "recommendations"
  );
  const [page, setPage] = React.useState(1);
  const [allRelatedMovies, setAllRelatedMovies] = React.useState<
    MovieDetailType[]
  >([]);
  const [trailerOpen, setTrailerOpen] = React.useState(false);

  const { reducedMotion, refreshScrollTrigger } = useMotion();
  const { notifyHeroReady } = usePageTransition();

  const {
    data: movie,
    isLoading,
    isFetching: isFetchingMovie,
    error,
    refetch: refetchMovie,
  } = useMoviesDetail({ id, initialData: initialMovie });
  const {
    data: keywords,
    isLoading: isLoadingKeywords,
    isFetching: isFetchingKeywords,
    refetch: refetchKeywords,
  } = useMovieKeywords({ id, initialData: initialKeywords });
  const { refetch: refetchTrailer } = useMovieTrailer({ id });
  const {
    data: credits,
    isLoading: isLoadingCredits,
    isError: isCreditsError,
    isFetching: isFetchingCredits,
    refetch: refetchCredits,
  } = useMovieCredits({ id, initialData: initialCredits });
  const collectionQuery = useCollection(movie?.belongs_to_collection?.id);
  const recQuery = useMediaRecommendations("movie", id, page);
  const simQuery = useMoviesSimilar({ id, page });
  const activeRelatedQuery =
    simMode === "recommendations" ? recQuery : simQuery;
  const relatedData = activeRelatedQuery.data;
  const isLoadingRelated =
    activeRelatedQuery.isLoading || activeRelatedQuery.isFetching;
  const isRelatedError = activeRelatedQuery.isError;
  const refetchRelated = activeRelatedQuery.refetch;

  const pageScopeRef = React.useRef<HTMLDivElement | null>(null);
  const heroBgRef = React.useRef<HTMLDivElement | null>(null);
  const heroTitleRef = React.useRef<HTMLHeadingElement | null>(null);
  const synopsisRef = React.useRef<HTMLParagraphElement | null>(null);
  const factsStripRef = React.useRef<HTMLDivElement | null>(null);
  const castColARef = React.useRef<HTMLDivElement | null>(null);
  const castColBRef = React.useRef<HTMLDivElement | null>(null);
  const castSectionRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    setSimMode("recommendations");
    setPage(1);
    setAllRelatedMovies([]);
  }, [id]);

  React.useEffect(() => {
    const results = relatedData?.results as MovieDetailType[] | undefined;
    if (!results) return;
    setAllRelatedMovies((prev) => {
      if (page === 1) {
        return results;
      }
      const existingIds = new Set(prev.map((m) => m.id));
      const next = results.filter((m) => !existingIds.has(m.id));
      return next.length > 0 ? [...prev, ...next] : prev;
    });
  }, [relatedData, page, simMode]);

  React.useEffect(() => {
    if (!isLoading && !isLoadingKeywords && movie) {
      refreshScrollTrigger();
    }
  }, [
    isLoading,
    isLoadingKeywords,
    isLoadingCredits,
    collectionQuery.data?.id,
    allRelatedMovies.length,
    simMode,
    movie,
    refreshScrollTrigger,
  ]);

  const isHeroReady = Boolean(!isLoading && !isLoadingKeywords && movie && keywords);

  React.useEffect(() => {
    if (isHeroReady) {
      notifyHeroReady();
    }
  }, [isHeroReady, notifyHeroReady, movie?.id]);

  useParallax(heroBgRef, {
    yPercent: 14,
    scaleFrom: 1.05,
    scaleTo: 1.14,
    enabled: isHeroReady,
  });

  useSplitReveal(heroTitleRef, {
    type: "lines",
    trigger: "intro",
    enabled: isHeroReady,
    resetKey: movie?.id,
  });

  // Scroll-linked synopsis word reveal + Facts count-up + Cast dual-speed columns
  useGSAP(
    () => {
      if (typeof window === "undefined" || !movie || reducedMotion) return;

      gsap.registerPlugin(ScrollTrigger);

      const synopsisEl = synopsisRef.current;
      if (synopsisEl) {
        const words = synopsisEl.querySelectorAll<HTMLElement>("[data-word]");
        if (words.length > 0) {
          gsap.fromTo(
            words,
            { opacity: 0.2 },
            {
              opacity: 1,
              stagger: 0.03,
              ease: "none",
              scrollTrigger: {
                trigger: synopsisEl,
                start: "top 82%",
                end: "bottom 55%",
                scrub: true,
              },
            }
          );
        }
      }

      const factsEl = factsStripRef.current;
      if (factsEl) {
        const countNodes =
          factsEl.querySelectorAll<HTMLElement>("[data-count-target]");
        countNodes.forEach((node) => {
          const target = Number(node.dataset.countTarget || "0");
          const kind = node.dataset.countKind;
          const finalText = node.dataset.countFinal || "";
          if (!Number.isFinite(target) || target <= 0) return;

          const state = { value: 0 };
          gsap.to(state, {
            value: target,
            duration: MOTION_DURATION.entranceSlow,
            ease: MOTION_EASE.out,
            scrollTrigger: {
              trigger: factsEl,
              start: "top 85%",
              once: true,
            },
            onUpdate: () => {
              if (kind === "currency") {
                node.textContent = formatCompactCurrency(Math.round(state.value));
              } else if (kind === "runtime") {
                node.textContent = formatRuntime(Math.round(state.value));
              }
            },
            onComplete: () => {
              node.textContent = finalText;
            },
          });
        });
      }

      if (!isMobileViewport() && castSectionRef.current) {
        if (castColARef.current) {
          gsap.fromTo(
            castColARef.current,
            { y: 18 },
            {
              y: -26,
              ease: "none",
              scrollTrigger: {
                trigger: castSectionRef.current,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            }
          );
        }
        if (castColBRef.current) {
          gsap.fromTo(
            castColBRef.current,
            { y: -12 },
            {
              y: 38,
              ease: "none",
              scrollTrigger: {
                trigger: castSectionRef.current,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            }
          );
        }
      }
    },
    {
      scope: pageScopeRef,
      dependencies: [
        reducedMotion,
        movie?.id,
        movie?.overview,
        credits?.cast?.length,
      ],
      revertOnUpdate: true,
    }
  );

  const handleLoadMore = React.useCallback(() => {
    if (relatedData && page >= relatedData.total_pages) return;
    if (isLoadingRelated) return;
    setPage((prev) => prev + 1);
  }, [relatedData, page, isLoadingRelated]);

  const hasMore = relatedData ? page < relatedData.total_pages : false;

  if (!movie_id) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <EmptyState
          title="Movie ID missing"
          message="Select a film from the home shelf to view its details."
        />
      </main>
    );
  }

  if (isLoading || isLoadingKeywords) {
    return (
      <main className="min-h-dvh">
        <SkeletonGroup label="Fetching feature film dossier">
          <MovieDetailEditorialSkeleton />
        </SkeletonGroup>
      </main>
    );
  }

  if (error || !movie || !keywords || !keywords.keywords) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <ErrorState
          title="Feature record unavailable"
          message="We could not retrieve details for this movie."
          onRetry={() => {
            refetchMovie();
            refetchKeywords();
            refetchCredits();
            refetchRelated();
            refetchTrailer();
          }}
          retrying={isFetchingMovie || isFetchingKeywords || isFetchingCredits}
        />
      </main>
    );
  }

  const synopsisWords = (movie.overview || "").trim().split(/\s+/).filter(Boolean);
  const topCast = (credits?.cast ?? []).slice(0, 8);
  const castColEven = topCast.filter((_, i) => i % 2 === 0);
  const castColOdd = topCast.filter((_, i) => i % 2 === 1);

  const budgetNumber = Number(movie.budget) || 0;
  const revenueNumber = Number(movie.revenue) || 0;
  const runtimeNumber = Number(movie.runtime) || 0;

  return (
    <div ref={pageScopeRef} className="min-h-dvh pb-24 xrinema-fade-in">
      {/* 1. FULL-BLEED BACKDROP HERO (NO surrounding card, overlapping bottom poster) */}
      <section
        data-hero-backdrop
        className="relative bg-[#0A0A0A] text-[#EDEBE6] pt-24 pb-12 sm:pb-16 min-h-[76svh] flex flex-col justify-between overflow-visible"
      >
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div ref={heroBgRef} className="h-full w-full will-change-transform">
            <TmdbImage
              path={movie.backdrop_path}
              size="backdrop"
              eager
              fetchPriority="high"
              alt={`${movie.title} backdrop`}
              className="h-full w-full rounded-none border-0"
              imgClassName="object-cover"
            />
          </div>
          <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/55 to-[#0A0A0A]/75" />
        </div>

        <div className="editorial-container relative z-10 pt-2">
          <TransitionLink
            to="/"
            transitionLabel="Xrinema Home"
            className="inline-flex min-h-11 items-center gap-2 font-mono-meta text-xs text-[#EDEBE6]/80 hover:text-[#EDEBE6] transition-colors"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to home</span>
          </TransitionLink>
        </div>

        <div className="editorial-container relative z-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pt-14">
          <div className="lg:col-span-9 space-y-5">
            <p className="font-mono-meta text-xs text-[#EDEBE6]/80 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{formatYear(movie.release_date)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRuntime(movie.runtime)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatLanguageName(movie.original_language)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRating(movie.vote_average)} RATING</span>
            </p>

            <h1
              ref={heroTitleRef}
              data-split="lines"
              className="font-display text-[clamp(3.25rem,8.5vw,9.5rem)] leading-[0.84] tracking-[-0.04em] text-[#EDEBE6] max-w-5xl break-words"
            >
              {movie.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                data-cursor="PLAY"
                className="inline-flex min-h-11 items-center gap-2.5 rounded-xs bg-[var(--c-accent)] px-6 py-3 font-mono-meta text-xs font-medium text-[#0A0A0A] hover:brightness-110 transition"
              >
                <Play className="size-3.5" aria-hidden="true" />
                <span>Trailer</span>
              </button>

              {movie.release_date && (
                <span className="font-mono-meta text-[11px] text-[#EDEBE6]/70">
                  Release {formatEditorialDate(movie.release_date)}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 lg:justify-self-end -mb-24 sm:-mb-28 relative z-20 w-36 sm:w-44 md:w-52">
            <TmdbImage
              path={movie.poster_path}
              size="poster"
              aspectRatio="2 / 3"
              eager
              alt={`${movie.title} poster`}
              className="w-full rounded-xs border border-[#EDEBE6]/20 shadow-2xl"
            />
          </div>
        </div>
      </section>

      <TrailerModal
        open={trailerOpen}
        onOpenChange={setTrailerOpen}
        movieId={movie.id}
        movieTitle={movie.title}
      />

      {/* 2. SYNOPSIS: 2-Column Editorial Spread + Word-by-Word Scroll Reveal */}
      <section className="editorial-container pt-32 sm:pt-36 pb-16 md:pb-24">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 items-start">
          <aside className="md:col-span-4 md:sticky md:top-24 space-y-6 border-t border-border pt-5">
            <div className="space-y-1">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                02 / Synopsis
              </p>
              <p className="text-sm text-foreground/85 italic leading-relaxed">
                {movie.tagline || "Feature Overview"}
              </p>
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                Release Date
              </p>
              <p className="text-sm font-medium">
                {formatEditorialDate(movie.release_date)}
              </p>
            </div>

            {movie.genres && movie.genres.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="font-mono-meta text-[11px] text-muted-foreground">
                  Genres
                </p>
                <ul className="divide-y divide-border/70 border-y border-border/70">
                  {movie.genres.map((g) => (
                    <li key={g.id}>
                      <TransitionLink
                        to={`/discover?media=movie&genre=${g.id}`}
                        transitionLabel={g.name}
                        className="group flex items-center justify-between py-2 font-mono-meta text-[11px] hover:text-[var(--c-accent-text)] transition-colors"
                      >
                        <span>{g.name}</span>
                        <ArrowUpRight
                          className="size-3 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </TransitionLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          <div className="md:col-span-8 border-t border-border pt-5">
            {synopsisWords.length > 0 ? (
              <p
                ref={synopsisRef}
                className="text-2xl sm:text-[1.65rem] md:text-[2rem] leading-[1.35] font-normal text-foreground"
              >
                {synopsisWords.map((word, idx) => (
                  <React.Fragment key={idx}>
                    <span
                      data-word
                      className={reducedMotion ? "opacity-100" : "opacity-100"}
                    >
                      {word}
                    </span>{" "}
                  </React.Fragment>
                ))}
              </p>
            ) : (
              <EmptyState
                title="No synopsis filed"
                message="Plot overview copy has not been showed yet."
              />
            )}
          </div>
        </div>
      </section>

      {/* 3. FACTS STRIP: Large Numerals + Count-up + ONE accent numeral (Revenue) */}
      <section className="editorial-container pb-20 md:pb-24">
        <div
          ref={factsStripRef}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-y border-border divide-y sm:divide-y-0 sm:divide-x divide-border"
        >
          <div className="py-6 sm:px-5 first:sm:pl-0 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Budget
            </p>
            <p
              data-count-target={budgetNumber > 0 ? budgetNumber : undefined}
              data-count-kind="currency"
              data-count-final={formatCompactCurrency(movie.budget)}
              className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none tabular-nums"
            >
              {formatCompactCurrency(movie.budget)}
            </p>
          </div>

          <div className="py-6 sm:px-5 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Revenue
            </p>
            <p
              data-count-target={revenueNumber > 0 ? revenueNumber : undefined}
              data-count-kind="currency"
              data-count-final={formatCompactCurrency(movie.revenue)}
              className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none tabular-nums text-[var(--c-accent-text)]"
            >
              {formatCompactCurrency(movie.revenue)}
            </p>
          </div>

          <div className="py-6 sm:px-5 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Runtime
            </p>
            <p
              data-count-target={runtimeNumber > 0 ? runtimeNumber : undefined}
              data-count-kind="runtime"
              data-count-final={formatRuntime(movie.runtime)}
              className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none tabular-nums"
            >
              {formatRuntime(movie.runtime)}
            </p>
          </div>

          <div className="py-6 sm:px-5 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Language
            </p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none">
              {formatLanguageName(movie.original_language)}
            </p>
          </div>

          <div className="py-6 sm:px-5 last:sm:pr-0 col-span-2 sm:col-span-1 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Status
            </p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none">
              {movie.status || "—"}
            </p>
          </div>
        </div>
      </section>

      {/* 4. CAST: Sticky Left Heading + Staggered Dual-Speed Portrait Columns */}
      <section
        ref={castSectionRef}
        className="editorial-container pb-20 md:pb-28"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              04 / Billed Ensemble
            </p>
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-[clamp(3rem,6vw,5.25rem)] leading-[0.84]">
                Cast
              </h2>
              <span className="font-mono-meta text-sm text-muted-foreground">
                ({credits?.cast?.length ?? 0})
              </span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
              Principal performers featured in front of the camera. Explore every
              department in the complete credits ledger.
            </p>
            <TransitionLink
              to="cast"
              transitionLabel={`${movie.title} Cast`}
              data-cursor="HOME"
              className="group inline-flex min-h-11 items-center gap-2 border-b border-border pb-1 font-mono-meta text-xs hover:border-foreground transition-colors"
            >
              <span>Full cast &amp; crew</span>
              <ArrowRight
                className="size-3.5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </TransitionLink>
          </div>

          <div className="lg:col-span-8">
            {isLoadingCredits ? (
              <SkeletonGroup
                label="Fetching billed cast"
                className="grid grid-cols-2 gap-6"
              >
                {Array.from({ length: loadingConfig.counts.castCards }).map(
                  (_, idx) => (
                    <CastCardSkeleton key={idx} className="w-full" />
                  )
                )}
              </SkeletonGroup>
            ) : isCreditsError ? (
              <ErrorState
                title="Cast unavailable"
                message="Unable to load cast profiles for this title."
                onRetry={refetchCredits}
                retrying={isFetchingCredits}
              />
            ) : topCast.length === 0 ? (
              <EmptyState
                title="No cast recorded"
                message="No credited performers are linked to this release."
              />
            ) : (
              <div className="grid grid-cols-2 gap-5 sm:gap-8 items-start">
                <div ref={castColARef} className="space-y-6 sm:space-y-8 will-change-transform">
                  {castColEven.map((person: Cast) => (
                    <CastPortraitCard key={person.id} person={person} />
                  ))}
                </div>

                <div
                  ref={castColBRef}
                  className="space-y-6 sm:space-y-8 mt-10 sm:mt-16 will-change-transform"
                >
                  {castColOdd.map((person: Cast) => (
                    <CastPortraitCard key={person.id} person={person} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. COLLECTION + WATCH PROVIDERS + MEDIA GALLERY */}
      {collectionQuery.data && collectionQuery.data.parts.length > 0 && (
        <section className="editorial-container pb-20 md:pb-24">
          <div className="border-t border-border pt-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono-meta text-[11px] text-muted-foreground">
                  Franchise Ledger
                </p>
                <h2 className="font-display text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[0.88]">
                  {collectionQuery.data.name}
                </h2>
              </div>
              <span className="font-mono-meta text-xs text-muted-foreground">
                {collectionQuery.data.parts.length} Installments
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {[...collectionQuery.data.parts]
                .sort((a, b) =>
                  (a.release_date || "9999").localeCompare(b.release_date || "9999")
                )
                .map((part, idx) => {
                  const isCurrent = part.id === movie.id;
                  return (
                    <TransitionLink
                      key={part.id}
                      to={`/movie/${part.id}/${encodeURIComponent(part.title)}`}
                      transitionLabel={part.title}
                      transitionBackdrop={part.backdrop_path}
                      data-cursor={isCurrent ? "NOW" : "OPEN"}
                      className={`group block space-y-2 ${isCurrent ? "opacity-100" : "opacity-85 hover:opacity-100"
                        }`}
                    >
                      <TmdbImage
                        path={part.poster_path}
                        size="card"
                        aspectRatio="2 / 3"
                        alt={part.title}
                        className={`w-full rounded-xs ${isCurrent ? "ring-1 ring-[var(--c-accent)]" : ""
                          }`}
                        imgClassName="group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="flex items-center justify-between font-mono-meta text-[10px] text-muted-foreground">
                        <span>{String(idx + 1).padStart(2, "0")}</span>
                        <span>{formatYear(part.release_date)}</span>
                      </div>
                      <h3 className="font-display text-lg leading-[0.95] group-hover:text-[var(--c-accent-text)] transition-colors line-clamp-2">
                        {part.title}
                      </h3>
                    </TransitionLink>
                  );
                })}
            </div>
          </div>
        </section>
      )}

      <section className="editorial-container pb-20 md:pb-24 space-y-14">
        <WatchProvidersStrip mediaType="movie" id={movie.id} />
        <MediaGalleryStrip mediaType="movie" id={movie.id} title={movie.title} />
      </section>

      {/* 6. KEYWORDS: Clickable Outlined Mono Tags */}
      <section className="editorial-container pb-20 md:pb-24">
        <div className="border-t border-border pt-8 space-y-4">
          <p className="font-mono-meta text-[11px] text-muted-foreground">
            05 / Thematic Tags
          </p>
          {(keywords.keywords as Array<{ id: number; name: string }>).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No thematic tags catalogued.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2.5">
              {keywords.keywords.map((kw) => (
                <li key={kw.id}>
                  <TransitionLink
                    to={`/discover?media=movie&keyword=${kw.id}&keywordName=${encodeURIComponent(
                      kw.name
                    )}`}
                    transitionLabel={kw.name}
                    className="inline-block rounded-xs border border-border px-3 py-1.5 font-mono-meta text-[11px] text-foreground/85 hover:border-foreground hover:bg-secondary/60 transition-colors"
                  >
                    {kw.name}
                  </TransitionLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 7. RECOMMENDED & SIMILAR FILMS: Asymmetric Mosaic Grid + InlineLoader Load More */}
      <section className="editorial-container">
        <div className="border-t border-border pt-10 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                06 / Related Screening
              </p>
              <h2 className="font-display text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.86]">
                Related Films
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div
                role="group"
                aria-label="Related titles source"
                className="inline-flex rounded-xs border border-border bg-card p-0.5"
              >
                {(
                  [
                    { key: "recommendations", label: "Recommended" },
                    { key: "similar", label: "Similar" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={simMode === opt.key}
                    onClick={() => {
                      if (simMode === opt.key) return;
                      setSimMode(opt.key);
                      setPage(1);
                      setAllRelatedMovies([]);
                    }}
                    className={`min-h-9 px-3 rounded-xs font-mono-meta text-[11px] transition-colors ${simMode === opt.key
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="font-mono-meta text-xs text-muted-foreground">
                {allRelatedMovies.length} Shown
              </span>
            </div>
          </div>

          {isLoadingRelated && allRelatedMovies.length === 0 ? (
            <SkeletonGroup
              label="Fetching related titles"
              className="grid grid-cols-2 md:grid-cols-12 gap-5"
            >
              {Array.from({ length: loadingConfig.counts.desktopPosters }).map(
                (_, idx) => (
                  <PosterSkeleton
                    key={idx}
                    className={
                      idx === 0
                        ? "col-span-2 md:col-span-6 w-full"
                        : "col-span-1 md:col-span-3 w-full"
                    }
                  />
                )
              )}
            </SkeletonGroup>
          ) : isRelatedError && allRelatedMovies.length === 0 ? (
            <ErrorState
              title="Related titles unavailable"
              message="Unable to load recommendations for this movie."
              onRetry={() => refetchRelated()}
              retrying={isLoadingRelated}
            />
          ) : allRelatedMovies.length === 0 ? (
            <EmptyState
              title="No related titles"
              message="No matching releases were returned for this title."
            />
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-12 gap-5 items-start">
                {allRelatedMovies.map((item, idx) => {
                  const isFeatured = idx === 0;
                  return (
                    <TransitionLink
                      key={item.id}
                      to={`/movie/${item.id}/${encodeURIComponent(item.title)}`}
                      transitionLabel={item.title}
                      transitionBackdrop={item.backdrop_path}
                      data-cursor="OPEN"
                      className={`group block space-y-2.5 ${isFeatured
                        ? "col-span-2 md:col-span-6 md:row-span-2"
                        : "col-span-1 md:col-span-3"
                        }`}
                    >
                      <TmdbImage
                        path={item.poster_path}
                        size={isFeatured ? "poster" : "card"}
                        aspectRatio="2 / 3"
                        alt={item.title}
                        className="w-full rounded-xs"
                        imgClassName="group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="flex items-center justify-between gap-2 font-mono-meta text-[10px] text-muted-foreground">
                        <span>{formatYear(item.release_date)}</span>
                        <span>{formatRating(item.vote_average)}</span>
                      </div>
                      <h3
                        className={`font-display leading-[0.9] group-hover:text-[var(--c-accent-text)] transition-colors ${isFeatured
                          ? "text-3xl sm:text-4xl"
                          : "text-xl sm:text-2xl"
                          }`}
                      >
                        {item.title}
                      </h3>
                    </TransitionLink>
                  );
                })}
              </div>

              {hasMore && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={isLoadingRelated}
                    aria-busy={isLoadingRelated}
                    className="inline-flex min-h-11 items-center gap-3 rounded-xs border border-border px-6 py-2.5 font-mono-meta text-xs hover:border-foreground hover:bg-secondary/60 transition disabled:opacity-60"
                  >
                    {isLoadingRelated ? (
                      <InlineLoader label="Fetching next related releases" />
                    ) : (
                      <>
                        <span>Load more titles</span>
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function CastPortraitCard({ person }: { person: Cast }) {
  return (
    <TransitionLink
      to={`/person/${person.id}?name=${encodeURIComponent(person.name)}`}
      transitionLabel={person.name}
      data-cursor="PERSON"
      className="group relative block overflow-hidden rounded-xs border border-border"
    >
      <TmdbImage
        path={person.profile_path}
        size="poster"
        fallbackKind="person"
        aspectRatio="3 / 4"
        alt={person.name}
        className="w-full rounded-none border-0"
        imgClassName="group-hover:scale-105 transition-transform duration-500"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-4 pt-12 text-[#EDEBE6]">
        <div className="overflow-hidden">
          <p className="font-display text-2xl sm:text-3xl leading-[0.9] transition-transform duration-300 group-hover:-translate-y-0.5">
            {person.name}
          </p>
        </div>
        <p className="mt-1 font-mono-meta text-[10px] text-[#EDEBE6]/75 truncate">
          {person.character || "Cast"}
        </p>
      </div>
    </TransitionLink>
  );
}
