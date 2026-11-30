import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface EditorialPaginationProps {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

function buildPageWindow(
  current: number,
  total: number
): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) {
    pages.push("ellipsis");
  }

  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }

  if (right < total - 1) {
    pages.push("ellipsis");
  }

  pages.push(total);
  return pages;
}

export function EditorialPagination({
  page,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "items",
}: EditorialPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1 || totalItems === 0) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);
  const windowItems = buildPageWindow(safePage, totalPages);

  return (
    <nav
      aria-label={`Pagination for ${itemLabel}`}
      data-testid="editorial-pagination"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-border pt-6"
    >
      <p className="font-mono-meta text-[11px] text-muted-foreground tabular-nums">
        Showing {startItem}–{endItem} of {totalItems} {itemLabel}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xs border border-border px-2.5 font-mono-meta text-[11px] text-foreground transition-colors hover:border-foreground hover:bg-secondary/60 disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only sm:ml-1">Prev</span>
        </button>

        {windowItems.map((entry, idx) =>
          entry === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              aria-hidden="true"
              className="inline-flex min-h-10 min-w-7 items-center justify-center font-mono-meta text-[11px] text-muted-foreground select-none"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-label={`Page ${entry}`}
              aria-current={entry === safePage ? "page" : undefined}
              className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-xs border px-2.5 font-mono-meta text-[11px] tabular-nums transition-colors ${
                entry === safePage
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-transparent text-foreground hover:border-foreground hover:bg-secondary/60"
              }`}
            >
              {entry}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xs border border-border px-2.5 font-mono-meta text-[11px] text-foreground transition-colors hover:border-foreground hover:bg-secondary/60 disabled:opacity-40 disabled:pointer-events-none"
        >
          <span className="sr-only sm:not-sr-only sm:mr-1">Next</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
