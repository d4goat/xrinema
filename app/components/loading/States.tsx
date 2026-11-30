import * as React from "react";
import { AlertTriangle, Film, RotateCcw } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { InlineLoader } from "./InlineLoader";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

export function ErrorState({
  title = "Signal interrupted",
  message = "We could not retrieve these records right now.",
  onRetry,
  retrying = false,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid="error-state"
      className={cn(
        "flex flex-col items-start gap-4 rounded-lg border border-[var(--c-line)] bg-[var(--c-surface)] p-6 text-[var(--c-fg)]",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[var(--c-line)] bg-[var(--c-surface-2)] text-[var(--c-accent-text)]">
          <AlertTriangle className="size-4" aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-semibold tracking-wide uppercase font-mono">
            {title}
          </p>
          <p className="text-sm text-[var(--c-muted)]">{message}</p>
        </div>
      </div>

      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={retrying}
          aria-busy={retrying}
          onClick={onRetry}
          className="gap-2 cursor-pointer"
        >
          {retrying ? (
            <InlineLoader />
          ) : (
            <RotateCcw className="size-3.5" aria-hidden="true" />
          )}
          <span>Retry</span>
        </Button>
      )}
    </div>
  );
}

export interface EmptyStateProps {
  title?: string;
  message?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title = "Nothing queued",
  message = "No titles or credits matched this request.",
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      data-testid="empty-state"
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-dashed border-[var(--c-line)] bg-[var(--c-surface)] p-6 text-[var(--c-fg)]",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[var(--c-line)] bg-[var(--c-surface-2)] text-[var(--c-muted)]">
          <Film className="size-4" aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-semibold tracking-wide uppercase font-mono">
            {title}
          </p>
          <p className="text-sm text-[var(--c-muted)]">{message}</p>
        </div>
      </div>
      {action}
    </div>
  );
}
