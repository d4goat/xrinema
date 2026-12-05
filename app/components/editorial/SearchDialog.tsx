import * as React from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { useMultiSearch } from "~/api/tmdb";
import { EmptyState, InlineLoader, TmdbImage } from "~/components/loading";
import { usePageTransition } from "~/components/motion/TransitionProvider";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "~/components/ui/dialog";
import { buildMediaHref, formatYear } from "~/lib/format";
import type { MultiSearchItem } from "~/types/movie";

export { buildMediaHref };

interface SearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
  const [input, setInput] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const { transitionTo } = usePageTransition();

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(input.trim());
    }, 240);
    return () => window.clearTimeout(timer);
  }, [input]);

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  const { data, isFetching } = useMultiSearch(debouncedQuery, 1);
  const previewItems = (data?.results ?? []).slice(0, 7);

  const navigateAndClose = (
    href: string,
    label: string,
    backdropPath?: string | null
  ) => {
    onOpenChange(false);
    transitionTo(href, label, backdropPath);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    navigateAndClose(`/search?q=${encodeURIComponent(q)}`, `Search: ${q}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="!top-8 !translate-y-0 sm:!top-16 max-w-2xl rounded-xs border border-border bg-background p-0 text-foreground shadow-2xl z-[1025] overflow-hidden"
      >
        <DialogTitle className="sr-only">Search Xrinema Archive</DialogTitle>
        <DialogDescription className="sr-only">
          Search across movies, television series, and cast or crew people.
        </DialogDescription>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 border-b border-border px-4 py-3"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search movies, series, or people..."
            aria-label="Search query"
            className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          {isFetching && <InlineLoader className="text-[var(--c-accent-text)]" />}
          <DialogClose asChild>
            <button
              type="button"
              aria-label="Close search dialog"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xs border border-border hover:border-foreground transition-colors"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </DialogClose>
        </form>

        <div className="max-h-[60svh] overflow-y-auto p-3 space-y-2">
          {!debouncedQuery ? (
            <div className="px-3 py-6 text-center space-y-2">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                Type a film title, TV show, or actor name
              </p>
              <button
                type="button"
                onClick={() => navigateAndClose("/discover", "Discover Catalog")}
                className="inline-flex min-h-10 items-center gap-2 rounded-xs border border-border px-4 font-mono-meta text-[11px] hover:border-foreground transition-colors"
              >
                <span>Browse Discover Catalog</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : previewItems.length === 0 && !isFetching ? (
            <EmptyState
              title="No archive matches"
              message={`Nothing matched "${debouncedQuery}".`}
            />
          ) : (
            <ul className="divide-y divide-border">
              {previewItems.map((item) => {
                const label = item.title || item.name || "Untitled";
                const date = item.release_date || item.first_air_date;
                const imgPath =
                  item.media_type === "person" ? item.profile_path : item.poster_path;
                const href = buildMediaHref(item);
                return (
                  <li key={`${item.media_type}-${item.id}`}>
                    <button
                      type="button"
                      onClick={() =>
                        navigateAndClose(
                          href,
                          label,
                          item.media_type === "person" ? null : item.backdrop_path
                        )
                      }
                      className="flex w-full items-center gap-3.5 px-2 py-2.5 text-left hover:bg-secondary/60 transition-colors"
                    >
                      <TmdbImage
                        path={imgPath}
                        size="thumb"
                        fallbackKind={item.media_type === "person" ? "person" : "movie"}
                        aspectRatio="2 / 3"
                        alt=""
                        className="w-9 shrink-0 rounded-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{label}</p>
                        <p className="font-mono-meta text-[10px] text-muted-foreground">
                          {item.media_type === "tv"
                            ? "TV Series"
                            : item.media_type === "person"
                              ? item.known_for_department || "Person"
                              : "Movie"}
                          {date ? ` · ${formatYear(date)}` : ""}
                        </p>
                      </div>
                      <ArrowRight className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {debouncedQuery && (
          <div className="flex items-center justify-between border-t border-border bg-card/50 px-4 py-2.5">
            <span className="font-mono-meta text-[10px] text-muted-foreground">
              {data?.total_results ?? 0} Matches
            </span>
            <button
              type="button"
              onClick={() =>
                navigateAndClose(
                  `/search?q=${encodeURIComponent(debouncedQuery)}`,
                  `Search: ${debouncedQuery}`
                )
              }
              className="inline-flex min-h-9 items-center gap-1.5 font-mono-meta text-[11px] hover:text-[var(--c-accent-text)] transition-colors"
            >
              <span>View all results</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
