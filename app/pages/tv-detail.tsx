import * as React from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Play } from "lucide-react";
import { useParams } from "react-router";
import {
  useMediaRecommendations,
  useTvCredits,
  useTvDetail,
  useTvKeywords,
  useTvSeason,
  useTvSimilar,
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
  SeasonsStripSkeleton,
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
  formatEditorialDate,
  formatLanguageName,
  formatRating,
  formatRuntime,
  formatYear,
} from "~/lib/format";
import { buildSeoMeta, buildTvJsonLd } from "~/lib/seo";
import { getRequestOrigin, TMDB_SSR_TTL, tmdbServerGet } from "~/lib/tmdb.server";
import type { Cast, Credits, TvDetail as TvDetailType } from "~/types/movie";
import type { Route } from "./+types/tv-detail";

export async function loader({ params, request }: Route.LoaderArgs) {
  const id = params.tv_id ?? "";
  const origin = getRequestOrigin(request);
  const rawTitle = params.tv_title
    ? decodeURIComponent(params.tv_title)
    : "Series";

  const [tv, credits] = await Promise.all([
    id ? tmdbServerGet<TvDetailType>(`/tv/${id}`, { language: "en-US" }, TMDB_SSR_TTL.detail) : null,
    id ? tmdbServerGet<Credits>(`/tv/${id}/credits`, { language: "en-US" }, TMDB_SSR_TTL.detail) : null,
  ]);

  const canonicalTitle = tv?.name || rawTitle;
  const canonicalUrl = id
    ? `${origin}/tv/${id}/${encodeURIComponent(canonicalTitle)}`
    : `${origin}/discover?media=tv`;

  return {
    canonicalUrl,
    tv: tv ?? undefined,
    credits: credits ?? undefined,
  };
}

export function meta({ loaderData, params }: Route.MetaArgs) {
  const fallbackTitle = params.tv_title
    ? decodeURIComponent(params.tv_title)
    : "Series Detail";
  const tv = loaderData?.tv;
  const title = tv?.name || fallbackTitle;
  const year = formatYear(tv?.first_air_date);
  const fullTitle = year !== "—" ? `${title} (${year}) | XRINEMA` : `${title} | XRINEMA`;
  const imageUrl =
    resolveTmdbImageUrl(tv?.backdrop_path, "backdrop") ||
    resolveTmdbImageUrl(tv?.poster_path, "poster");
  const canonicalUrl = loaderData?.canonicalUrl;

  return buildSeoMeta({
    title: fullTitle,
    description:
      tv?.overview ||
      tv?.tagline ||
      `Explore ${title} seasons, episodes, cast, and streaming providers on XRINEMA.`,
    canonicalUrl,
    imageUrl,
    imageAlt: `${title} backdrop`,
    type: "video.tv_show",
    jsonLd:
      tv && canonicalUrl ? buildTvJsonLd(tv, loaderData?.credits, canonicalUrl) : null,
  });
}

export default function TvDetail({
  loaderData,
}: Partial<Route.ComponentProps> = {}) {
  const { tv_id } = useParams();
  const id = tv_id ?? "";
  const numericId = Number(id);
  const initialTv =
    loaderData?.tv && loaderData.tv.id === numericId ? loaderData.tv : undefined;
  const initialCredits =
    loaderData?.credits && loaderData.credits.id === numericId
      ? loaderData.credits
      : undefined;
  const [selectedSeason, setSelectedSeason] = React.useState<number | null>(null);
  const [simPage, setSimPage] = React.useState(1);
  const [simMode, setSimMode] = React.useState<"recommendations" | "similar">(
    "recommendations"
  );
  const [trailerOpen, setTrailerOpen] = React.useState(false);

  const { refreshScrollTrigger } = useMotion();
  const { notifyHeroReady } = usePageTransition();

  const {
    data: tv,
    isLoading,
    isFetching: isFetchingTv,
    error,
    refetch: refetchTv,
  } = useTvDetail({ id, initialData: initialTv });
  const { data: credits, isLoading: isLoadingCredits } = useTvCredits({
    id,
    initialData: initialCredits,
  });
  const { data: keywords } = useTvKeywords({ id });

  const seasons = tv?.seasons ?? [];
  const activeSeasonNumber = React.useMemo(() => {
    if (selectedSeason !== null) return selectedSeason;
    const regular = seasons.find((s) => s.season_number >= 1);
    return regular ? regular.season_number : seasons[0]?.season_number ?? null;
  }, [selectedSeason, seasons]);

  const {
    data: seasonDetail,
    isLoading: isLoadingSeason,
    isError: isSeasonError,
    isFetching: isFetchingSeason,
    refetch: refetchSeason,
  } = useTvSeason({ id, seasonNumber: activeSeasonNumber });

  const recQuery = useMediaRecommendations("tv", id, simPage);
  const simQuery = useTvSimilar({ id, page: simPage });
  const relatedQuery = simMode === "recommendations" ? recQuery : simQuery;

  const heroBgRef = React.useRef<HTMLDivElement | null>(null);
  const heroTitleRef = React.useRef<HTMLHeadingElement | null>(null);

  React.useEffect(() => {
    setSelectedSeason(null);
    setSimPage(1);
  }, [id]);

  React.useEffect(() => {
    if (!isLoading && tv) {
      refreshScrollTrigger();
    }
  }, [isLoading, isLoadingCredits, activeSeasonNumber, tv, refreshScrollTrigger]);

  const isHeroReady = Boolean(!isLoading && tv);

  React.useEffect(() => {
    if (isHeroReady) {
      notifyHeroReady();
    }
  }, [isHeroReady, notifyHeroReady, tv?.id]);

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
    resetKey: tv?.id,
  });

  if (!tv_id) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <EmptyState
          title="Series ID missing"
          message="Select a television series from search or discover."
        />
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="min-h-dvh">
        <SkeletonGroup label="Fetching series dossier">
          <MovieDetailEditorialSkeleton />
        </SkeletonGroup>
      </main>
    );
  }

  if (error || !tv) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <ErrorState
          title="Series record unavailable"
          message="We could not retrieve details for this television series."
          onRetry={refetchTv}
          retrying={isFetchingTv}
        />
      </main>
    );
  }

  const topCast = (credits?.cast ?? []).slice(0, 8);
  const castColEven = topCast.filter((_, i) => i % 2 === 0);
  const castColOdd = topCast.filter((_, i) => i % 2 === 1);
  const avgRuntime = tv.episode_run_time?.[0] ?? null;
  const relatedItems = relatedQuery.data?.results ?? [];
  const hasMoreRelated = relatedQuery.data
    ? simPage < relatedQuery.data.total_pages
    : false;

  return (
    <div className="min-h-dvh pb-24 xrinema-fade-in">
      {/* 1. FULL-BLEED BACKDROP HERO */}
      <section
        data-hero-backdrop
        className="relative bg-[#0A0A0A] text-[#EDEBE6] pt-24 pb-12 sm:pb-16 min-h-[76svh] flex flex-col justify-between overflow-visible"
      >
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div ref={heroBgRef} className="h-full w-full will-change-transform">
            <TmdbImage
              path={tv.backdrop_path}
              size="backdrop"
              eager
              fetchPriority="high"
              alt={`${tv.name} backdrop`}
              className="h-full w-full rounded-none border-0"
              imgClassName="object-cover"
            />
          </div>
          <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/55 to-[#0A0A0A]/75" />
        </div>

        <div className="editorial-container relative z-10 pt-2">
          <TransitionLink
            to="/discover?media=tv"
            transitionLabel="Discover TV Series"
            className="inline-flex min-h-11 items-center gap-2 font-mono-meta text-xs text-[#EDEBE6]/80 hover:text-[#EDEBE6] transition-colors"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Discover series</span>
          </TransitionLink>
        </div>

        <div className="editorial-container relative z-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pt-14">
          <div className="lg:col-span-9 space-y-5">
            <p className="font-mono-meta text-xs text-[#EDEBE6]/80 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>TV SERIES</span>
              <span aria-hidden="true">·</span>
              <span>{formatYear(tv.first_air_date)}</span>
              {avgRuntime ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatRuntime(avgRuntime)} / EP</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>{formatLanguageName(tv.original_language)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRating(tv.vote_average)} RATING</span>
            </p>

            <h1
              ref={heroTitleRef}
              data-split="lines"
              className="font-display text-[clamp(3.25rem,8.5vw,9.5rem)] leading-[0.84] tracking-[-0.04em] text-[#EDEBE6] max-w-5xl break-words"
            >
              {tv.name}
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

              {tv.first_air_date && (
                <span className="font-mono-meta text-[11px] text-[#EDEBE6]/70">
                  Premiere {formatEditorialDate(tv.first_air_date)}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 lg:justify-self-end -mb-24 sm:-mb-28 relative z-20 w-36 sm:w-44 md:w-52">
            <TmdbImage
              path={tv.poster_path}
              size="poster"
              aspectRatio="2 / 3"
              eager
              alt={`${tv.name} poster`}
              className="w-full rounded-xs border border-[#EDEBE6]/20 shadow-2xl"
            />
          </div>
        </div>
      </section>

      <TrailerModal
        open={trailerOpen}
        onOpenChange={setTrailerOpen}
        movieId={tv.id}
        movieTitle={tv.name}
        mediaType="tv"
      />

      {/* 2. SYNOPSIS & CLICKABLE GENRES */}
      <section className="editorial-container pt-32 sm:pt-36 pb-16 md:pb-24">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 items-start">
          <aside className="md:col-span-4 md:sticky md:top-24 space-y-6 border-t border-border pt-5">
            <div className="space-y-1">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                02 / Series Premise
              </p>
              <p className="text-sm text-foreground/85 italic leading-relaxed">
                {tv.tagline || "Television Dossier"}
              </p>
            </div>

            {tv.networks && tv.networks.length > 0 && (
              <div className="space-y-1 border-t border-border pt-4">
                <p className="font-mono-meta text-[11px] text-muted-foreground">
                  Network
                </p>
                <p className="text-sm font-medium">
                  {tv.networks.map((n) => n.name).join(" · ")}
                </p>
              </div>
            )}

            {tv.genres && tv.genres.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="font-mono-meta text-[11px] text-muted-foreground">
                  Genres
                </p>
                <ul className="divide-y divide-border/70 border-y border-border/70">
                  {tv.genres.map((g) => (
                    <li key={g.id}>
                      <TransitionLink
                        to={`/discover?media=tv&genre=${g.id}`}
                        transitionLabel={`${g.name} Series`}
                        className="flex items-center justify-between py-2 font-mono-meta text-[11px] hover:text-[var(--c-accent-text)] transition-colors"
                      >
                        <span>{g.name}</span>
                        <ArrowUpRight className="size-3 opacity-60" aria-hidden="true" />
                      </TransitionLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          <div className="md:col-span-8 border-t border-border pt-5">
            {tv.overview ? (
              <p className="text-2xl sm:text-[1.65rem] md:text-[2rem] leading-[1.35] font-normal text-foreground">
                {tv.overview}
              </p>
            ) : (
              <EmptyState
                title="No synopsis filed"
                message="Overview copy has not been showed yet."
              />
            )}
          </div>
        </div>
      </section>

      {/* 3. FACTS STRIP (ONE accent numeral: Episodes) */}
      <section className="editorial-container pb-20">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-y border-border divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="py-6 sm:px-5 first:sm:pl-0 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">Seasons</p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none tabular-nums">
              {tv.number_of_seasons || "—"}
            </p>
          </div>
          <div className="py-6 sm:px-5 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">Episodes</p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none tabular-nums text-[var(--c-accent-text)]">
              {tv.number_of_episodes || "—"}
            </p>
          </div>
          <div className="py-6 sm:px-5 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">Runtime</p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none tabular-nums">
              {formatRuntime(avgRuntime)}
            </p>
          </div>
          <div className="py-6 sm:px-5 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">Language</p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none">
              {formatLanguageName(tv.original_language)}
            </p>
          </div>
          <div className="py-6 sm:px-5 last:sm:pr-0 col-span-2 sm:col-span-1 space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">Status</p>
            <p className="font-display text-[clamp(2rem,4vw,3.5rem)] leading-none">
              {tv.status || "—"}
            </p>
          </div>
        </div>
      </section>

      {/* 4. SEASONS & EPISODES EXPLORER */}
      {seasons.length > 0 && (
        <section className="editorial-container pb-20 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
            <div className="space-y-1">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                03 / Episode Ledger
              </p>
              <h2 className="font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[0.86]">
                Seasons
              </h2>
            </div>

            <div
              role="group"
              aria-label="Select season"
              className="flex flex-wrap gap-1.5"
            >
              {seasons.map((s) => {
                const active = s.season_number === activeSeasonNumber;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedSeason(s.season_number)}
                    className={`min-h-10 rounded-xs border px-3.5 font-mono-meta text-[11px] transition-colors ${active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {s.season_number === 0
                      ? "Specials"
                      : `S${String(s.season_number).padStart(2, "0")}`}
                  </button>
                );
              })}
            </div>
          </div>

          {isLoadingSeason ? (
            <SkeletonGroup label="Fetching season episodes">
              <SeasonsStripSkeleton />
            </SkeletonGroup>
          ) : isSeasonError ? (
            <ErrorState
              title="Season unavailable"
              message="Could not load episodes for this season."
              onRetry={refetchSeason}
              retrying={isFetchingSeason}
            />
          ) : !seasonDetail?.episodes || seasonDetail.episodes.length === 0 ? (
            <EmptyState
              title="No episodes listed"
              message="No episode entries were returned for this season."
            />
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {seasonDetail.episodes.map((ep) => (
                <article
                  key={ep.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-5 py-5 items-start"
                >
                  <TmdbImage
                    path={ep.still_path}
                    size="backdrop"
                    aspectRatio="16 / 9"
                    alt={`${ep.name} still`}
                    className="sm:col-span-3 w-full rounded-xs"
                  />
                  <div className="sm:col-span-9 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-meta text-[11px] text-muted-foreground">
                      <span>
                        Episode {String(ep.episode_number).padStart(2, "0")}
                      </span>
                      <span>
                        {formatEditorialDate(ep.air_date)}
                        {ep.runtime ? ` · ${formatRuntime(ep.runtime)}` : ""}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl leading-[0.92]">
                      {ep.name}
                    </h3>
                    {ep.overview && (
                      <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
                        {ep.overview}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. CAST */}
      <section className="editorial-container pb-20">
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
            <TransitionLink
              to="cast"
              transitionLabel={`${tv.name} Cast`}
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
              <SkeletonGroup label="Fetching cast" className="grid grid-cols-2 gap-6">
                {Array.from({ length: loadingConfig.counts.castCards }).map((_, idx) => (
                  <CastCardSkeleton key={idx} className="w-full" />
                ))}
              </SkeletonGroup>
            ) : topCast.length === 0 ? (
              <EmptyState title="No cast recorded" message="No credited cast members listed." />
            ) : (
              <div className="grid grid-cols-2 gap-5 sm:gap-8 items-start">
                <div className="space-y-6">
                  {castColEven.map((c: Cast) => (
                    <TransitionLink
                      key={c.id}
                      to={`/person/${c.id}?name=${encodeURIComponent(c.name)}`}
                      transitionLabel={c.name}
                      data-cursor="PERSON"
                      className="group relative block overflow-hidden rounded-xs border border-border"
                    >
                      <TmdbImage
                        path={c.profile_path}
                        size="poster"
                        fallbackKind="person"
                        aspectRatio="3 / 4"
                        alt={c.name}
                        className="w-full rounded-none border-0"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-12 text-[#EDEBE6]">
                        <p className="font-display text-2xl leading-[0.9]">{c.name}</p>
                        <p className="mt-1 font-mono-meta text-[10px] text-[#EDEBE6]/75 truncate">
                          {c.character || "Cast"}
                        </p>
                      </div>
                    </TransitionLink>
                  ))}
                </div>
                <div className="space-y-6 mt-10 sm:mt-16">
                  {castColOdd.map((c: Cast) => (
                    <TransitionLink
                      key={c.id}
                      to={`/person/${c.id}?name=${encodeURIComponent(c.name)}`}
                      transitionLabel={c.name}
                      data-cursor="PERSON"
                      className="group relative block overflow-hidden rounded-xs border border-border"
                    >
                      <TmdbImage
                        path={c.profile_path}
                        size="poster"
                        fallbackKind="person"
                        aspectRatio="3 / 4"
                        alt={c.name}
                        className="w-full rounded-none border-0"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-12 text-[#EDEBE6]">
                        <p className="font-display text-2xl leading-[0.9]">{c.name}</p>
                        <p className="mt-1 font-mono-meta text-[10px] text-[#EDEBE6]/75 truncate">
                          {c.character || "Cast"}
                        </p>
                      </div>
                    </TransitionLink>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. WATCH PROVIDERS & MEDIA GALLERY */}
      <section className="editorial-container pb-16 space-y-14">
        <WatchProvidersStrip mediaType="tv" id={tv.id} />
        <MediaGalleryStrip mediaType="tv" id={tv.id} title={tv.name} />
      </section>

      {/* 7. CLICKABLE KEYWORDS */}
      {keywords && keywords.keywords.length > 0 && (
        <section className="editorial-container pb-16">
          <div className="border-t border-border pt-8 space-y-4">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Thematic Tags
            </p>
            <ul className="flex flex-wrap gap-2.5">
              {keywords.keywords.map((kw) => (
                <li key={kw.id}>
                  <TransitionLink
                    to={`/discover?media=tv&keyword=${kw.id}&keywordName=${encodeURIComponent(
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
          </div>
        </section>
      )}

      {/* 8. RECOMMENDED / SIMILAR SERIES */}
      <section className="editorial-container">
        <div className="border-t border-border pt-10 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.86]">
              Related Series
            </h2>
            <div
              role="group"
              aria-label="Related series source"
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
                    setSimMode(opt.key);
                    setSimPage(1);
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
          </div>

          {relatedQuery.isLoading ? (
            <SkeletonGroup label="Fetching related series" className="grid grid-cols-2 md:grid-cols-12 gap-5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <PosterSkeleton
                  key={idx}
                  className={idx === 0 ? "col-span-2 md:col-span-6 w-full" : "col-span-1 md:col-span-3 w-full"}
                />
              ))}
            </SkeletonGroup>
          ) : relatedItems.length === 0 ? (
            <EmptyState title="No related series" message="No matching series recommendations found." />
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-12 gap-5 items-start">
                {relatedItems.slice(0, 12).map((item, idx) => {
                  const itemTitle = item.name || item.title || "Untitled";
                  const isFeatured = idx === 0;
                  return (
                    <TransitionLink
                      key={item.id}
                      to={`/tv/${item.id}/${encodeURIComponent(itemTitle)}`}
                      transitionLabel={itemTitle}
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
                        alt={itemTitle}
                        className="w-full rounded-xs"
                        imgClassName="group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="flex items-center justify-between gap-2 font-mono-meta text-[10px] text-muted-foreground">
                        <span>{formatYear(item.first_air_date || item.release_date)}</span>
                        <span>{formatRating(item.vote_average)}</span>
                      </div>
                      <h3 className={`font-display leading-[0.9] ${isFeatured ? "text-3xl" : "text-xl"}`}>
                        {itemTitle}
                      </h3>
                    </TransitionLink>
                  );
                })}
              </div>

              {hasMoreRelated && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    disabled={relatedQuery.isFetching}
                    onClick={() => setSimPage((p) => p + 1)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xs border border-border px-6 font-mono-meta text-xs hover:border-foreground transition"
                  >
                    {relatedQuery.isFetching ? <InlineLoader /> : "Load next batch"}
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
