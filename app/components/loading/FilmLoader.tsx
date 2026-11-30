import * as React from "react";
import { cn } from "~/lib/utils";
import { InlineLoader } from "./InlineLoader";

export interface FilmLoaderProps {
  className?: string;
  label?: string;
}

export function FilmLoader({
  className,
  label = "Preparing film reel",
}: FilmLoaderProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      tabIndex={-1}
      className={cn(
        "inline-flex items-center gap-3 px-3.5 py-2 rounded-sm border border-[var(--c-line)] bg-[var(--c-surface)] text-[var(--c-fg)]",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="grid grid-cols-3 gap-[2px] px-1 py-1 border-y border-dashed border-[var(--c-line)] bg-[var(--c-bg)]"
      >
        <span className="h-2.5 w-2 bg-[var(--c-surface-2)]" />
        <span className="h-2.5 w-2 bg-[var(--c-accent)]" />
        <span className="h-2.5 w-2 bg-[var(--c-surface-2)]" />
      </div>
      <InlineLoader className="text-[var(--c-accent-text)]" />
    </div>
  );
}
