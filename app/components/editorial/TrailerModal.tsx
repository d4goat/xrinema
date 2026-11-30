import { X } from "lucide-react";
import { useMovieTrailer, useTvVideos } from "~/api/tmdb";
import { EmptyState, ErrorState, FilmLoader } from "~/components/loading";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "~/components/ui/dialog";

interface TrailerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  movieId: number | string;
  movieTitle: string;
  mediaType?: "movie" | "tv";
}

function TrailerPlayer({
  movieId,
  movieTitle,
  mediaType,
}: {
  movieId: number | string;
  movieTitle: string;
  mediaType: "movie" | "tv";
}) {
  const movieQuery = useMovieTrailer({ id: mediaType === "movie" ? movieId : "" });
  const tvQuery = useTvVideos({ id: mediaType === "tv" ? movieId : "" });
  const { data: trailer, isLoading, isError, isFetching, refetch } =
    mediaType === "tv" ? tvQuery : movieQuery;

  const video =
    trailer?.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
    trailer?.find((v) => v.site === "YouTube");

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[50svh] items-center justify-center">
        <FilmLoader label="Cueing feature trailer" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full min-h-[50svh] items-center justify-center">
        <ErrorState
          title="Trailer stream unavailable"
          message={`Unable to load video feed for ${movieTitle}.`}
          onRetry={refetch}
          retrying={isFetching}
          className="max-w-md bg-[#141414] text-[#EDEBE6] border-[#EDEBE6]/15"
        />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="flex h-full min-h-[50svh] items-center justify-center">
        <EmptyState
          title="No trailer indexed"
          message={`No playable trailer video was returned for ${movieTitle}.`}
          className="max-w-md bg-[#141414] text-[#EDEBE6] border-[#EDEBE6]/20"
        />
      </div>
    );
  }

  return (
    <div className="relative mx-auto w-full max-w-6xl aspect-video bg-black border border-[#EDEBE6]/15 overflow-hidden">
      <iframe
        title={`${movieTitle} Trailer`}
        src={`https://www.youtube.com/embed/${video.key}?autoplay=1&rel=0`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full"
      />
    </div>
  );
}

export function TrailerModal({
  open,
  onOpenChange,
  movieId,
  movieTitle,
  mediaType = "movie",
}: TrailerModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="!fixed !inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 !w-dvw !h-dvh !max-w-none rounded-none border-0 bg-[#0A0A0A]/96 text-[#EDEBE6] p-4 sm:p-8 flex flex-col justify-between z-[1025]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EDEBE6]/15 pb-4">
          <div className="space-y-1">
            <p className="font-mono-meta text-[11px] text-[#A39E93]">
              Screening Room
            </p>
            <DialogTitle className="font-display text-3xl sm:text-5xl leading-[0.88] text-[#EDEBE6]">
              {movieTitle}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Fullscreen official trailer modal for {movieTitle}. Press Escape to close.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <button
              type="button"
              aria-label="Close trailer modal"
              data-cursor="CLOSE"
              className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-xs border border-[#EDEBE6]/25 px-4 font-mono-meta text-[11px] text-[#EDEBE6] hover:border-[var(--c-accent)] hover:text-[var(--c-accent)] transition-colors"
            >
              <X className="size-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </DialogClose>
        </div>

        <div className="my-auto py-4">
          {open && movieId ? (
            <TrailerPlayer
              movieId={movieId}
              movieTitle={movieTitle}
              mediaType={mediaType}
            />
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-[#EDEBE6]/15 pt-4 font-mono-meta text-[11px] text-[#A39E93]">
          <span>Press ESC to return to dossier</span>
          <span>XRINEMA THEATRICAL STREAM</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
