import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { useLoaderData, useParams } from "react-router";
import { usePersonCombinedCredits } from "~/api/tmdb";
import {
  FilmographyTimeline,
  normalizeCombinedCredits,
} from "~/components/editorial/FilmographyTimeline";
import {
  EmptyState,
  ErrorState,
  FilmographyLedgerSkeleton,
  SkeletonGroup,
} from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { buildSeoMeta } from "~/lib/seo";
import { getRequestOrigin } from "~/lib/tmdb.server";
import type { Route } from "./+types/movie-per-cast";

export function loader({ params, request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const origin = getRequestOrigin(request);
  const person_name = url.searchParams.get("name");
  return {
    person_id: params.person_id,
    person_name,
    canonicalUrl: params.person_id
      ? `${origin}/person/${params.person_id}/more-movie`
      : `${origin}/`,
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const name = loaderData?.person_name;
  return buildSeoMeta({
    title: name ? `${name} — Full Filmography | XRINEMA` : "Filmography | XRINEMA",
    description: name
      ? `Complete chronological movie and television filmography for ${name}.`
      : "Complete chronological movie and television filmography ledger.",
    canonicalUrl: loaderData?.canonicalUrl,
    type: "profile",
  });
}

export default function MoviePerCast() {
  const { person_id } = useParams();
  const { person_name } = useLoaderData<typeof loader>();
  const { refreshScrollTrigger } = useMotion();

  const {
    data: credits,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePersonCombinedCredits({ id: person_id ?? "" });

  React.useEffect(() => {
    if (!isLoading && credits) {
      refreshScrollTrigger();
    }
  }, [isLoading, credits, refreshScrollTrigger]);

  const totalCount = React.useMemo(
    () => normalizeCombinedCredits(credits).length,
    [credits]
  );

  if (!person_id) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <EmptyState
          title="Person ID missing"
          message="Select a cast or crew member to browse complete filmography."
        />
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="min-h-dvh">
        <SkeletonGroup label="Fetching full filmography ledger">
          <FilmographyLedgerSkeleton />
        </SkeletonGroup>
      </main>
    );
  }

  if (error) {
    return (
      <main className="editorial-container pt-28 pb-16 min-h-dvh">
        <ErrorState
          title="Filmography unavailable"
          message="We could not retrieve credits for this profile."
          onRetry={refetch}
          retrying={isFetching}
        />
      </main>
    );
  }

  return (
    <main className="editorial-container pt-28 pb-24 min-h-dvh space-y-12 xrinema-fade-in">
      <header className="border-b border-border pb-8 space-y-6">
        <TransitionLink
          to={`/person/${person_id}${person_name ? `?name=${encodeURIComponent(person_name)}` : ""
            }`}
          transitionLabel={person_name || "Person Dossier"}
          className="inline-flex min-h-11 items-center gap-2 font-mono-meta text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to dossier</span>
        </TransitionLink>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Complete Archival Filmography
            </p>
            <h1 className="font-display text-[clamp(2.75rem,7vw,6.5rem)] leading-[0.86]">
              {person_name || "Filmography"}
            </h1>
          </div>

          <div className="font-mono-meta text-xs">
            <span className="font-display text-3xl text-[var(--c-accent-text)] mr-1.5">
              {totalCount}
            </span>
            Appearances
          </div>
        </div>
      </header>

      <FilmographyTimeline credits={credits} title="Chronological Ledger" />
    </main>
  );
}
