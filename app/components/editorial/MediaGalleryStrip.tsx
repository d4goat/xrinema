import * as React from "react";
import { X } from "lucide-react";
import { useMediaImages } from "~/api/tmdb";
import { EmptyState, Shimmer, SkeletonGroup, TmdbImage } from "~/components/loading";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "~/components/ui/dialog";
import type { ImageAsset } from "~/types/movie";

interface MediaGalleryStripProps {
  mediaType: "movie" | "tv";
  id: number | string;
  title: string;
}

export function MediaGalleryStrip({
  mediaType,
  id,
  title,
}: MediaGalleryStripProps) {
  const [kind, setKind] = React.useState<"backdrops" | "posters">("backdrops");
  const [preview, setPreview] = React.useState<ImageAsset | null>(null);
  const { data, isLoading } = useMediaImages(mediaType, id);

  const items = React.useMemo(() => {
    const raw = kind === "backdrops" ? data?.backdrops : data?.posters;
    return (raw ?? []).slice(0, 8);
  }, [data, kind]);

  return (
    <div className="border-t border-border pt-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-mono-meta text-[11px] text-muted-foreground">
          Stills &amp; Artwork
        </p>
        <div
          role="group"
          aria-label="Gallery media type"
          className="inline-flex rounded-xs border border-border bg-card p-0.5"
        >
          {(
            [
              { key: "backdrops", label: "Backdrops" },
              { key: "posters", label: "Posters" },
            ] as const
          ).map((tab) => {
            const active = kind === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setKind(tab.key)}
                className={`min-h-9 px-3 rounded-xs font-mono-meta text-[11px] transition-colors ${
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <SkeletonGroup label="Fetching artwork gallery" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Shimmer key={idx} className="w-full aspect-video rounded-xs" />
          ))}
        </SkeletonGroup>
      ) : items.length === 0 ? (
        <EmptyState
          title="No artwork indexed"
          message={`No ${kind} are available for ${title}.`}
        />
      ) : (
        <div
          className={
            kind === "backdrops"
              ? "grid grid-cols-2 md:grid-cols-4 gap-4"
              : "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4"
          }
        >
          {items.map((img, idx) => (
            <button
              key={`${img.file_path}-${idx}`}
              type="button"
              onClick={() => setPreview(img)}
              data-cursor="ZOOM"
              className="group block w-full overflow-hidden rounded-xs border border-border text-left"
            >
              <TmdbImage
                path={img.file_path}
                size={kind === "backdrops" ? "backdrop" : "card"}
                aspectRatio={kind === "backdrops" ? "16 / 9" : "2 / 3"}
                alt={`${title} ${kind === "backdrops" ? "still" : "poster"} ${idx + 1}`}
                className="w-full rounded-none border-0"
                imgClassName="group-hover:scale-105 transition-transform duration-500"
              />
            </button>
          ))}
        </div>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent
          showCloseButton={false}
          className="!fixed !inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 !w-dvw !h-dvh !max-w-none rounded-none border-0 bg-[#0A0A0A]/96 text-[#EDEBE6] p-4 sm:p-8 flex flex-col justify-between z-[1025]"
        >
          <div className="flex items-center justify-between border-b border-[#EDEBE6]/15 pb-4">
            <DialogTitle className="font-mono-meta text-xs text-[#EDEBE6]">
              {title} · {kind === "backdrops" ? "Frame Still" : "Key Art"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Full-resolution artwork preview for {title}
            </DialogDescription>
            <DialogClose asChild>
              <button
                type="button"
                aria-label="Close artwork preview"
                className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-xs border border-[#EDEBE6]/25 px-4 font-mono-meta text-[11px] hover:border-[var(--c-accent)] transition-colors"
              >
                <X className="size-4" aria-hidden="true" />
                <span>Close</span>
              </button>
            </DialogClose>
          </div>

          <div className="my-auto flex items-center justify-center max-h-[80svh] overflow-hidden">
            {preview && (
              <TmdbImage
                path={preview.file_path}
                size="original"
                eager
                aspectRatio={kind === "backdrops" ? "16 / 9" : "2 / 3"}
                alt={`${title} artwork preview`}
                className={
                  kind === "backdrops"
                    ? "w-full max-w-6xl max-h-[76svh] rounded-xs border border-[#EDEBE6]/15"
                    : "h-[74svh] w-auto max-w-full rounded-xs border border-[#EDEBE6]/15"
                }
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
