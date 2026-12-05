import * as React from "react";
import { gsap } from "gsap";
import { ArrowRight, ChevronDown } from "lucide-react";
import _ from "lodash";
import { useParams } from "react-router";
import { usePersonCombinedCredits, usePersonDetail } from "~/api/tmdb";
import { FilmographyTimeline } from "~/components/editorial/FilmographyTimeline";
import {
  EmptyState,
  ErrorState,
  PersonEditorialSkeleton,
  PosterSkeleton,
  RankedListSkeleton,
  SkeletonGroup,
  TmdbImage,
} from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { useSplitReveal } from "~/hooks/useSplitReveal";
import { resolveTmdbImageUrl } from "~/components/loading/loading.config";
import { formatEditorialDate, formatYear } from "~/lib/format";
import { MOTION_DURATION, MOTION_EASE } from "~/lib/motion";
import { buildPersonJsonLd, buildSeoMeta } from "~/lib/seo";
import { getRequestOrigin, TMDB_SSR_TTL, tmdbServerGet } from "~/lib/tmdb.server";
import type { Person, PersonCombined } from "~/types/person";
import type { Route } from "./+types/cast-detail";

export async function loader({ params, request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const origin = getRequestOrigin(request);
  const person_name = url.searchParams.get("name");
  const id = params.person_id ?? "";
  const person = id
    ? await tmdbServerGet<Person>(`/person/${id}`, { language: "en-US" }, TMDB_SSR_TTL.detail)
    : null;

  return {
    person_id: params.person_id,
    person_name: person?.name || person_name,
    person: person ?? undefined,
    canonicalUrl: id ? `${origin}/person/${id}` : `${origin}/`,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const person = loaderData?.person;
  const name = person?.name || loaderData?.person_name || "Person";
  const imageUrl = resolveTmdbImageUrl(person?.profile_path, "poster");
  const canonicalUrl = loaderData?.canonicalUrl;

  return buildSeoMeta({
    title: `${name} | XRINEMA`,
    description:
      person?.biography ||
      `Explore ${name}'s biography, notable credits, and complete filmography on XRINEMA.`,
    canonicalUrl,
    imageUrl,
    imageAlt: `${name} portrait`,
    type: "profile",
    jsonLd:
      person && canonicalUrl ? buildPersonJsonLd(person, canonicalUrl) : null,
  });
}

export default function CastDetail({
  loaderData,
}: Partial<Route.ComponentProps> = {}) {
  const { person_id } = useParams();
  const id = person_id ?? "";
  const initialPerson =
    loaderData?.person && loaderData.person.id === Number(id)
      ? loaderData.person
      : undefined;
  const [bioExpanded, setBioExpanded] = React.useState(false);
  const { reducedMotion, refreshScrollTrigger } = useMotion();

  const bioBoxRef = React.useRef<HTMLDivElement | null>(null);
  const bioContentRef = React.useRef<HTMLParagraphElement | null>(null);
  const hasMountedBioRef = React.useRef(false);

  const {
    data: person,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePersonDetail({ id, initialData: initialPerson });
  const {
    data: credits,
    isLoading: isLoadingCredits,
    isFetching: isFetchingCredits,
    error: creditsError,
    refetch: refetchCredits,
  } = usePersonCombinedCredits({ id });

  const nameHeadingRef = React.useRef<HTMLHeadingElement | null>(null);

  useSplitReveal(nameHeadingRef, {
    type: "lines",
    trigger: "intro",
    enabled: Boolean(person),
    resetKey: person?.id,
  });

  React.useEffect(() => {
    if (!isLoading && person) {
      refreshScrollTrigger();
    }
  }, [isLoading, isLoadingCredits, bioExpanded, person, credits, refreshScrollTrigger]);

  React.useEffect(() => {
    const box = bioBoxRef.current;
    const inner = bioContentRef.current;
    if (!box || !inner || !person?.biography || person.biography.trim().length <= 360) {
      return;
    }

    const COLLAPSED_PX = 136;

    if (!hasMountedBioRef.current) {
      hasMountedBioRef.current = true;
      gsap.set(box, { height: bioExpanded ? "auto" : COLLAPSED_PX });
      return;
    }

    if (reducedMotion) {
      gsap.set(box, { height: bioExpanded ? "auto" : COLLAPSED_PX });
      refreshScrollTrigger();
      return;
    }

    const targetHeight = bioExpanded ? inner.scrollHeight : COLLAPSED_PX;
    if (!bioExpanded) {
      gsap.set(box, { height: box.getBoundingClientRect().height });
    }
    gsap.to(box, {
      height: targetHeight,
      duration: MOTION_DURATION.ui,
      ease: MOTION_EASE.out,
      onComplete: () => {
        if (bioExpanded) {
          gsap.set(box, { height: "auto" });
        }
        refreshScrollTrigger();
      },
    });
  }, [bioExpanded, person?.biography, reducedMotion, refreshScrollTrigger]);

  const knownFor = React.useMemo<PersonCombined[]>(() => {
    const raw = [...(credits?.cast ?? []), ...(credits?.crew ?? [])];
    if (raw.length === 0) return [];
    const unique = _.uniqBy(raw, (item) => `${item.media_type || "movie"}-${item.id}`);
    return _.orderBy(unique, ["popularity"], ["desc"]).slice(0, 6);
  }, [credits]);

  const totalCombinedCount =
    (credits?.cast?.length ?? 0) + (credits?.crew?.length ?? 0);

  if (!person_id) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <EmptyState
          title="Person ID missing"
          message="Select a cast or crew member from a film dossier."
        />
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="min-h-dvh">
        <SkeletonGroup label="Fetching person profile">
          <PersonEditorialSkeleton />
        </SkeletonGroup>
      </main>
    );
  }

  if (error || !person) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <ErrorState
          title="Profile unavailable"
          message="We could not retrieve biography details for this person."
          onRetry={() => {
            refetch();
            refetchCredits();
          }}
          retrying={isFetching || isFetchingCredits}
        />
      </main>
    );
  }

  const nameTokens = (person.name || "Unknown").trim().split(/\s+/);
  const biography = (person.biography || "").trim();
  const isLongBio = biography.length > 360;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 min-h-dvh pt-18 lg:pt-0 xrinema-fade-in">
      {/* LEFT (~42vw sticky full-height portrait on desktop) */}
      <aside className="lg:col-span-5 lg:sticky lg:top-0 lg:h-[100svh] border-b lg:border-b-0 lg:border-r border-border bg-card">
        <TmdbImage
          path={person.profile_path}
          size="poster"
          fallbackKind="person"
          eager
          alt={person.name}
          className="w-full h-[64svh] lg:h-full rounded-none border-0"
          objectPosition="50% 20%"
        />
      </aside>

      {/* RIGHT (Scrolling content column) */}
      <div className="lg:col-span-7 px-6 sm:px-10 lg:px-14 pt-12 lg:pt-24 pb-16 space-y-16 min-w-0">
        {/* Stacked Giant Name */}
        <header className="space-y-6">
          <p className="font-mono-meta text-[11px] text-muted-foreground">
            Credit Dossier // No. {person.id}
          </p>
          <h1
            ref={nameHeadingRef}
            data-split="lines"
            className="font-display text-[clamp(3.25rem,7vw,7.25rem)] leading-[0.84] tracking-[-0.04em]"
          >
            {nameTokens.map((word, idx) => (
              <span key={`${word}-${idx}`} className="block">
                {word}
              </span>
            ))}
          </h1>
        </header>

        {/* Fact Rows (ONE accent numeral: combined credits count) */}
        <section
          aria-label="Biographical facts"
          className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-y border-border py-6"
        >
          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] text-muted-foreground">
              Department
            </p>
            <p className="text-sm font-medium">
              {person.known_for_department || "—"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] text-muted-foreground">
              Born
            </p>
            <p className="text-sm font-medium">
              {formatEditorialDate(person.birthday)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] text-muted-foreground">
              Origin
            </p>
            <p className="text-sm font-medium truncate" title={person.place_of_birth || undefined}>
              {person.place_of_birth || "—"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] text-muted-foreground">
              Credits
            </p>
            <p className="font-display text-3xl leading-none tabular-nums text-[var(--c-accent-text)]">
              {totalCombinedCount || "—"}
            </p>
          </div>
        </section>

        {/* Biography with smooth CSS grid height animation and clean non-overlapping control */}
        <section className="space-y-4">
          <h2 className="font-mono-meta text-[11px] text-muted-foreground">
            Biography
          </h2>
          {!biography ? (
            <EmptyState
              title="Biography pending"
              message="No biography entry has been archived for this person yet."
            />
          ) : (
            <div>
              <div
                ref={bioBoxRef}
                className="relative overflow-hidden"
                style={!isLongBio ? undefined : { height: bioExpanded ? "auto" : 136 }}
              >
                <p
                  ref={bioContentRef}
                  className="whitespace-pre-line text-base leading-relaxed text-foreground/90 pb-2"
                >
                  {biography}
                </p>

                {isLongBio && !bioExpanded && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-background to-transparent"
                  />
                )}
              </div>

              {isLongBio && (
                <div className="mt-4">
                  <button
                    type="button"
                    aria-expanded={bioExpanded}
                    onClick={() => setBioExpanded((prev) => !prev)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xs border border-border px-4 py-2 font-mono-meta text-[11px] hover:border-foreground transition-colors"
                  >
                    <span>
                      {bioExpanded ? "Collapse biography" : "Read full biography"}
                    </span>
                    <ChevronDown
                      className={`size-3.5 transition-transform duration-300 ${
                        bioExpanded ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* "Known For" Overlapping Stacked Cards */}
        <section className="space-y-5">
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="font-display text-3xl sm:text-4xl leading-[0.88]">
              Known For
            </h2>
            <TransitionLink
              to={`/person/${person.id}/more-movie?name=${encodeURIComponent(
                person.name
              )}`}
              transitionLabel={`${person.name} Filmography`}
              className="group inline-flex min-h-11 items-center gap-1.5 font-mono-meta text-[11px] text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Full archive</span>
              <ArrowRight
                className="size-3.5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </TransitionLink>
          </div>

          {isLoadingCredits ? (
            <SkeletonGroup
              label="Fetching filmography highlights"
              className="flex gap-3 overflow-hidden"
            >
              {Array.from({ length: 5 }).map((_, idx) => (
                <PosterSkeleton key={idx} className="w-36 shrink-0" />
              ))}
            </SkeletonGroup>
          ) : creditsError ? (
            <ErrorState
              title="Known-for credits unavailable"
              message="We could not retrieve notable titles."
              onRetry={refetchCredits}
              retrying={isFetchingCredits}
            />
          ) : knownFor.length === 0 ? (
            <EmptyState
              title="No notable titles"
              message="No highlighted film credits matched this person."
            />
          ) : (
            <div className="flex items-start overflow-x-auto sm:overflow-visible pt-4 pb-6 no-scrollbar">
              {knownFor.map((item, idx) => {
                const label = item.title || item.name || "Untitled";
                const date = item.release_date || item.first_air_date;
                const isMovie = (item.media_type ?? "movie") === "movie";
                const cardInner = (
                  <div className="space-y-2 bg-card border border-border rounded-xs p-2 shadow-xl">
                    <TmdbImage
                      path={item.poster_path}
                      size="card"
                      aspectRatio="2 / 3"
                      alt={label}
                      className="w-36 sm:w-44 rounded-xs border-0"
                    />
                    <div className="px-0.5 space-y-0.5">
                      <p className="font-mono-meta text-[10px] text-muted-foreground">
                        {formatYear(date)} · {isMovie ? "Film" : "Series"}
                      </p>
                      <p className="font-display text-lg leading-[0.95] truncate max-w-[144px] sm:max-w-[176px]">
                        {label}
                      </p>
                    </div>
                  </div>
                );

                const stackClasses = `relative isolate shrink-0 transition-transform duration-300 ease-out hover:-translate-y-4 hover:!z-30 focus-visible:!z-30 ${
                  idx === 0 ? "ml-0" : "-ml-6 sm:-ml-9"
                } ${idx % 2 === 1 ? "mt-5" : ""}`;

                const targetHref = isMovie
                  ? `/movie/${item.id}/${encodeURIComponent(label)}`
                  : `/tv/${item.id}/${encodeURIComponent(label)}`;

                return (
                  <TransitionLink
                    key={`${item.id}-${idx}`}
                    to={targetHref}
                    transitionLabel={label}
                    transitionBackdrop={item.backdrop_path}
                    data-cursor="OPEN"
                    className={stackClasses}
                  >
                    {cardInner}
                  </TransitionLink>
                );
              })}
            </div>
          )}
        </section>

        {/* Real Year-Grouped Filmography Timeline with Segmented Filter & Hover Preview */}
        <section>
          {isLoadingCredits ? (
            <SkeletonGroup label="Synchronizing complete filmography">
              <RankedListSkeleton rows={6} />
            </SkeletonGroup>
          ) : creditsError ? (
            <ErrorState
              title="Filmography unavailable"
              message="Could not retrieve full timeline credits."
              onRetry={refetchCredits}
              retrying={isFetchingCredits}
            />
          ) : (
            <FilmographyTimeline credits={credits} pageSize={20} />
          )}
        </section>
      </div>
    </div>
  );
}
