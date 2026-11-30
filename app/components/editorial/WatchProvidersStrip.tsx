import { ExternalLink } from "lucide-react";
import { useWatchProviders } from "~/api/tmdb";
import {
  EmptyState,
  ErrorState,
  SkeletonGroup,
  TmdbImage,
  WatchProvidersSkeleton,
} from "~/components/loading";
import { useWatchRegion, WATCH_REGIONS } from "~/hooks/useWatchRegion";
import type { WatchProvider } from "~/types/movie";

interface WatchProvidersStripProps {
  mediaType: "movie" | "tv";
  id: number | string;
}

function ProviderGroup({
  label,
  items,
}: {
  label: string;
  items: WatchProvider[] | undefined;
}) {
  if (!items || items.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <p className="font-mono-meta text-[10px] text-muted-foreground">{label}</p>
      <ul className="flex flex-wrap gap-2.5">
        {items.map((provider) => (
          <li
            key={`${label}-${provider.provider_id}`}
            className="inline-flex items-center gap-2.5 rounded-xs border border-border bg-card px-3 py-1.5"
          >
            <TmdbImage
              path={provider.logo_path}
              size="thumb"
              aspectRatio="1 / 1"
              alt={provider.provider_name}
              className="size-6 shrink-0 rounded-xs border-0"
            />
            <span className="text-xs font-medium">{provider.provider_name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WatchProvidersStrip({
  mediaType,
  id,
}: WatchProvidersStripProps) {
  const [region, setRegion] = useWatchRegion();
  const { data, isLoading, isError, isFetching, refetch } = useWatchProviders(
    mediaType,
    id
  );

  const regional = data?.results?.[region];
  const hasOffers = Boolean(
    regional &&
      ((regional.flatrate && regional.flatrate.length > 0) ||
        (regional.rent && regional.rent.length > 0) ||
        (regional.buy && regional.buy.length > 0))
  );

  return (
    <div className="border-t border-border pt-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono-meta text-[11px] text-muted-foreground">
            Where to Watch
          </p>
          <p className="text-xs text-muted-foreground">
            Regional availability via JustWatch &amp; TMDB
          </p>
        </div>

        <div
          role="group"
          aria-label="Streaming region"
          className="inline-flex rounded-xs border border-border bg-card p-0.5"
        >
          {WATCH_REGIONS.map((code) => {
            const active = region === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => setRegion(code)}
                className={`min-h-9 px-3 rounded-xs font-mono-meta text-[11px] transition-colors ${
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {code}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <SkeletonGroup label="Fetching streaming availability">
          <WatchProvidersSkeleton />
        </SkeletonGroup>
      ) : isError ? (
        <ErrorState
          title="Watch options unavailable"
          message="Could not retrieve streaming providers right now."
          onRetry={refetch}
          retrying={isFetching}
        />
      ) : !hasOffers ? (
        <EmptyState
          title={`No offers listed in ${region}`}
          message="Switch region above to check other territories."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ProviderGroup label="Stream" items={regional?.flatrate} />
            <ProviderGroup label="Rent" items={regional?.rent} />
            <ProviderGroup label="Buy" items={regional?.buy} />
          </div>

          {regional?.link && (
            <a
              href={regional.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-mono-meta text-[11px] text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Inspect full Watch options on TMDB</span>
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
