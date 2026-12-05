import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import { EditorialPagination } from "~/components/editorial/EditorialPagination";
import { HoverPreview } from "~/components/editorial/HoverPreview";
import { EmptyState, TmdbImage } from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import { formatYear } from "~/lib/format";
import type { CombinedCredits, PersonCombined } from "~/types/person";

export interface NormalizedCredit {
  uid: string;
  id: number;
  title: string;
  mediaType: "movie" | "tv";
  releaseDate: string;
  year: string;
  department: string;
  role: string;
  posterPath: string | null;
  backdropPath: string | null;
  popularity: number;
}

export function normalizeCombinedCredits(
  credits: CombinedCredits | undefined
): NormalizedCredit[] {
  if (!credits) return [];

  const entries: NormalizedCredit[] = [];
  const seen = new Set<string>();

  const pushItem = (
    raw: PersonCombined,
    department: string,
    role: string
  ) => {
    const mediaType: "movie" | "tv" = raw.media_type === "tv" ? "tv" : "movie";
    const title = (raw.title || raw.name || "Untitled").trim();
    const releaseDate = raw.release_date || raw.first_air_date || "";
    const yearRaw = formatYear(releaseDate);
    const year = yearRaw === "—" ? "TBA" : yearRaw;
    const uid = `${mediaType}-${raw.id}-${department}-${role}`;

    if (seen.has(uid)) return;
    seen.add(uid);

    entries.push({
      uid,
      id: raw.id,
      title,
      mediaType,
      releaseDate,
      year,
      department,
      role,
      posterPath: raw.poster_path ?? null,
      backdropPath: raw.backdrop_path ?? null,
      popularity: Number(raw.popularity) || 0,
    });
  };

  for (const item of credits.cast ?? []) {
    pushItem(item, "Acting", (item.character || "Cast").trim());
  }

  for (const item of credits.crew ?? []) {
    const dept = (item.department || item.departement || "Production").trim();
    pushItem(item, dept, (item.job || dept).trim());
  }

  return entries.sort((a, b) => {
    const aDated = Boolean(a.releaseDate);
    const bDated = Boolean(b.releaseDate);
    if (aDated && bDated) {
      return b.releaseDate.localeCompare(a.releaseDate);
    }
    if (aDated) return -1;
    if (bDated) return 1;
    return a.title.localeCompare(b.title);
  });
}

interface FilmographyTimelineProps {
  credits: CombinedCredits | undefined;
  pageSize?: number;
  title?: string;
}

export function FilmographyTimeline({
  credits,
  pageSize = 20,
  title = "Filmography",
}: FilmographyTimelineProps) {
  const sectionRef = React.useRef<HTMLDivElement | null>(null);
  const { refreshScrollTrigger } = useMotion();

  const allEntries = React.useMemo(
    () => normalizeCombinedCredits(credits),
    [credits]
  );

  const [mediaFilter, setMediaFilter] = React.useState<"all" | "movie" | "tv">(
    "all"
  );
  const [departmentFilter, setDepartmentFilter] = React.useState<string>("all");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [hoverEntry, setHoverEntry] = React.useState<{
    entry: NormalizedCredit | null;
    pos: { x: number; y: number } | null;
  }>({ entry: null, pos: null });

  const departments = React.useMemo(() => {
    const set = new Set<string>();
    for (const e of allEntries) {
      set.add(e.department);
    }
    const list = Array.from(set);
    list.sort((a, b) => {
      if (a === "Acting") return -1;
      if (b === "Acting") return 1;
      return a.localeCompare(b);
    });
    return list;
  }, [allEntries]);

  const filtered = React.useMemo(() => {
    return allEntries.filter((entry) => {
      if (mediaFilter !== "all" && entry.mediaType !== mediaFilter) return false;
      if (departmentFilter !== "all" && entry.department !== departmentFilter) {
        return false;
      }
      return true;
    });
  }, [allEntries, mediaFilter, departmentFilter]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [mediaFilter, departmentFilter, credits]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleEntries = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const handlePageChange = React.useCallback(
    (nextPage: number) => {
      setCurrentPage(nextPage);
      setHoverEntry({ entry: null, pos: null });
      window.requestAnimationFrame(() => {
        const el = sectionRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top < 24 || rect.top > window.innerHeight * 0.6) {
            const top = Math.max(0, window.scrollY + rect.top - 72);
            window.scrollTo({ top, behavior: "smooth" });
          }
        }
        refreshScrollTrigger();
      });
    },
    [refreshScrollTrigger]
  );

  const yearGroups = React.useMemo(() => {
    const map = new Map<string, NormalizedCredit[]>();
    for (const entry of visibleEntries) {
      const list = map.get(entry.year);
      if (list) list.push(entry);
      else map.set(entry.year, [entry]);
    }
    return Array.from(map.entries());
  }, [visibleEntries]);

  return (
    <div ref={sectionRef} className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-3xl sm:text-4xl leading-[0.88]">
            {title}
          </h2>
          <span className="font-mono-meta text-[11px] text-muted-foreground">
            {filtered.length}{" "}
            {filtered.length === 1 ? "Credit" : "Credits"}
          </span>
        </div>

        {/* Segmented Filters (no red pills — crisp neutral segmented controls) */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter credits by medium"
            className="inline-flex rounded-xs border border-border bg-card p-0.5"
          >
            {(
              [
                { key: "all", label: "All" },
                { key: "movie", label: "Film" },
                { key: "tv", label: "TV" },
              ] as const
            ).map((opt) => {
              const selected = mediaFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setMediaFilter(opt.key)}
                  className={`min-h-9 px-3.5 rounded-xs font-mono-meta text-[11px] transition-colors ${
                    selected
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {departments.length > 1 && (
            <div
              role="group"
              aria-label="Filter credits by department"
              className="inline-flex flex-wrap rounded-xs border border-border bg-card p-0.5"
            >
              <button
                type="button"
                aria-pressed={departmentFilter === "all"}
                onClick={() => setDepartmentFilter("all")}
                className={`min-h-9 px-3 rounded-xs font-mono-meta text-[11px] transition-colors ${
                  departmentFilter === "all"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All Depts
              </button>
              {departments.map((dept) => {
                const selected = departmentFilter === dept;
                return (
                  <button
                    key={dept}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDepartmentFilter(dept)}
                    className={`min-h-9 px-3 rounded-xs font-mono-meta text-[11px] transition-colors ${
                      selected
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {dept}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching credits"
          message="Adjust the medium or department filter to inspect other appearances."
        />
      ) : (
        <>
          <div
            className="divide-y divide-border border-b border-border"
            onMouseLeave={() => setHoverEntry({ entry: null, pos: null })}
          >
            {yearGroups.map(([year, items]) => (
              <div
                key={year}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 py-4 items-start"
              >
                <div className="sm:col-span-2 font-mono-meta text-xs text-muted-foreground pt-1 tabular-nums">
                  {year}
                </div>

                <div className="sm:col-span-10 divide-y divide-border/60">
                  {items.map((entry) => {
                    const rowBody = (
                      <div className="grid grid-cols-12 items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                        <div className="col-span-7 sm:col-span-6 flex items-center gap-3 min-w-0">
                          <TmdbImage
                            path={entry.posterPath}
                            size="thumb"
                            aspectRatio="2 / 3"
                            alt=""
                            className="w-8 shrink-0 rounded-xs md:hidden"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-sm sm:text-base truncate group-hover:text-[var(--c-accent-text)] transition-colors">
                              {entry.title}
                            </p>
                            <span className="font-mono-meta text-[10px] text-muted-foreground">
                              {entry.mediaType === "movie" ? "Film" : "TV Series"} ·{" "}
                              {entry.department}
                            </span>
                          </div>
                        </div>

                        <p className="col-span-4 sm:col-span-5 text-xs sm:text-sm text-muted-foreground truncate">
                          {entry.role || "—"}
                        </p>

                        <div className="col-span-1 justify-self-end">
                          <ArrowUpRight
                            className="size-3.5 opacity-45 group-hover:opacity-100 transition-opacity"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    );

                    const pointerHandlers = {
                      onMouseEnter: (e: React.MouseEvent<HTMLElement>) =>
                        setHoverEntry({
                          entry,
                          pos: { x: e.clientX, y: e.clientY },
                        }),
                      onMouseMove: (e: React.MouseEvent<HTMLElement>) =>
                        setHoverEntry({
                          entry,
                          pos: { x: e.clientX, y: e.clientY },
                        }),
                    };

                    const targetPath =
                      entry.mediaType === "tv"
                        ? `/tv/${entry.id}/${encodeURIComponent(entry.title)}`
                        : `/movie/${entry.id}/${encodeURIComponent(entry.title)}`;

                    return (
                      <TransitionLink
                        key={entry.uid}
                        to={targetPath}
                        transitionLabel={entry.title}
                        transitionBackdrop={entry.backdropPath}
                        data-cursor="OPEN"
                        className="group block"
                        {...pointerHandlers}
                      >
                        {rowBody}
                      </TransitionLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <EditorialPagination
            page={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={handlePageChange}
            itemLabel="credits"
          />
        </>
      )}

      <HoverPreview
        path={hoverEntry.entry?.posterPath}
        title={hoverEntry.entry?.title || ""}
        pointerPos={hoverEntry.pos}
        active={Boolean(hoverEntry.entry)}
      />
    </div>
  );
}
