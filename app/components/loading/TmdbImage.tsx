import * as React from "react";
import { Film, User } from "lucide-react";
import { cn } from "~/lib/utils";
import { loadingConfig, resolveTmdbImageUrl, type TmdbImageSizeKey } from "./loading.config";

export interface TmdbImageProps {
  path?: string | null;
  size?: TmdbImageSizeKey | string;
  alt: string;
  aspectRatio?: string;
  fallbackKind?: "movie" | "person";
  fallbackInitials?: string;
  eager?: boolean;
  fetchPriority?: "high" | "low" | "auto";
  className?: string;
  imgClassName?: string;
  objectPosition?: string;
}

function getInitials(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "XR";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function TmdbImage({
  path,
  size = "card",
  alt,
  aspectRatio,
  fallbackKind = "movie",
  fallbackInitials,
  eager = false,
  fetchPriority,
  className,
  imgClassName,
  objectPosition,
}: TmdbImageProps) {
  const [loaded, setLoaded] = React.useState(false);
  const [hasError, setHasError] = React.useState(false);
  const imgRef = React.useRef<HTMLImageElement | null>(null);

  const fullSrc = React.useMemo(
    () => resolveTmdbImageUrl(path, size),
    [path, size]
  );

  const thumbSrc = React.useMemo(() => {
    if (!path || /^https?:\/\//i.test(path)) return null;
    if (path === "/hero.png" || path === "/blank.png" || path === "/movie.jpg") {
      return null;
    }
    return resolveTmdbImageUrl(path, "thumb");
  }, [path]);

  React.useEffect(() => {
    setLoaded(false);
    setHasError(false);
  }, [fullSrc]);

  React.useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete || el.naturalWidth === 0) return;
    if (typeof el.decode === "function") {
      el.decode()
        .catch(() => undefined)
        .finally(() => setLoaded(true));
    } else {
      setLoaded(true);
    }
  }, [fullSrc]);

  const handleLoad = React.useCallback(
    (event: React.SyntheticEvent<HTMLImageElement>) => {
      const target = event.currentTarget;
      if (typeof target.decode === "function") {
        target
          .decode()
          .catch(() => undefined)
          .finally(() => setLoaded(true));
      } else {
        setLoaded(true);
      }
    },
    []
  );

  const initials = fallbackInitials ?? getInitials(alt);
  const showFallback = !fullSrc || hasError;

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-[var(--c-surface-2)] border border-[var(--c-line)]",
        className
      )}
      style={aspectRatio ? { aspectRatio } : undefined}
    >
      {showFallback ? (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--c-surface-2)] text-[var(--c-muted)] select-none p-3"
        >
          {fallbackKind === "person" ? (
            <User className="size-6 opacity-70" aria-hidden="true" />
          ) : (
            <Film className="size-6 opacity-70" aria-hidden="true" />
          )}
          <span className="font-mono text-xs tracking-widest uppercase opacity-80">
            {initials}
          </span>
        </div>
      ) : (
        <>
          {thumbSrc && !loaded && (
            <img
              src={thumbSrc}
              alt=""
              aria-hidden="true"
              loading={eager ? "eager" : "lazy"}
              className="absolute inset-0 h-full w-full object-cover scale-105 blur-md opacity-70 pointer-events-none"
              style={objectPosition ? { objectPosition } : undefined}
            />
          )}
          <img
            ref={imgRef}
            src={fullSrc}
            alt={alt}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={fetchPriority}
            onLoad={handleLoad}
            onError={() => setHasError(true)}
            style={{
              transitionDuration: `${loadingConfig.crossfadeMs}ms`,
              ...(objectPosition ? { objectPosition } : undefined),
            }}
            className={cn(
              "relative z-[1] h-full w-full object-cover transition-opacity ease-out",
              loaded ? "opacity-100" : "opacity-0",
              imgClassName
            )}
          />
        </>
      )}
    </div>
  );
}
