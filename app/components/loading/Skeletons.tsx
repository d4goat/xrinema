import * as React from "react";
import { cn } from "~/lib/utils";
import { Shimmer } from "./Shimmer";
import type { LoadingVariant } from "./loading.config";

export interface SkeletonGroupProps {
  label?: string;
  className?: string;
  children: React.ReactNode;
}

export function SkeletonGroup({
  label = "Synchronizing cinema archive",
  className,
  children,
}: SkeletonGroupProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      tabIndex={-1}
      className={cn("select-none", className)}
    >
      {children}
    </div>
  );
}

export interface PosterSkeletonProps {
  className?: string;
  posterClassName?: string;
  showMeta?: boolean;
  variant?: LoadingVariant;
}

export function PosterSkeleton({
  className,
  posterClassName,
  showMeta = true,
  variant,
}: PosterSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn("w-56 shrink-0 space-y-3", className)}
    >
      <Shimmer
        variant={variant}
        className={cn("w-full aspect-[2/3] rounded-lg", posterClassName)}
      />
      <div className="space-y-1.5">
        <Shimmer variant={variant} className="h-5 w-4/5 rounded-xs" />
        {showMeta && (
          <Shimmer variant={variant} className="h-3.5 w-2/5 rounded-xs opacity-75" />
        )}
      </div>
    </div>
  );
}

export interface BackdropSkeletonProps {
  className?: string;
  variant?: LoadingVariant;
}

export function BackdropSkeleton({
  className,
  variant,
}: BackdropSkeletonProps) {
  return (
    <Shimmer
      variant={variant}
      className={cn("w-full aspect-video rounded-lg", className)}
    />
  );
}

export interface HeroSkeletonProps {
  className?: string;
  variant?: LoadingVariant;
}

export function HeroSkeleton({ className, variant }: HeroSkeletonProps) {
  return (
    <section
      aria-hidden="true"
      tabIndex={-1}
      className={cn(
        "relative w-full min-h-dvh pt-80 overflow-hidden bg-[var(--c-surface)]",
        className
      )}
    >
      <Shimmer
        variant={variant}
        className="absolute inset-0 h-full w-full rounded-none border-0"
      />
      <div className="container relative z-10 px-8 space-y-3 max-w-3xl">
        <Shimmer variant={variant} className="h-12 w-full rounded-xs" />
        <Shimmer variant={variant} className="h-12 w-3/4 rounded-xs" />
      </div>
    </section>
  );
}

const LINE_WIDTHS = [
  "w-full",
  "w-11/12",
  "w-5/6",
  "w-4/5",
  "w-10/12",
  "w-2/3",
] as const;

export interface TextBlockSkeletonProps {
  lines?: number;
  className?: string;
  variant?: LoadingVariant;
}

export function TextBlockSkeleton({
  lines = 4,
  className,
  variant,
}: TextBlockSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn("space-y-2.5", className)}
    >
      {Array.from({ length: lines }).map((_, idx) => (
        <Shimmer
          key={idx}
          variant={variant}
          className={cn(
            "h-3.5 rounded-xs",
            LINE_WIDTHS[idx % LINE_WIDTHS.length]
          )}
        />
      ))}
    </div>
  );
}

export interface FactStripSkeletonProps {
  items?: number;
  className?: string;
  variant?: LoadingVariant;
}

export function FactStripSkeleton({
  items = 4,
  className,
  variant,
}: FactStripSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn("space-y-3", className)}
    >
      {Array.from({ length: items }).map((_, idx) => (
        <div key={idx} className="space-y-1.5">
          <Shimmer variant={variant} className="h-3 w-20 rounded-xs opacity-80" />
          <Shimmer variant={variant} className="h-4 w-36 rounded-xs" />
        </div>
      ))}
    </div>
  );
}

export interface CastCardSkeletonProps {
  className?: string;
  variant?: LoadingVariant;
}

export function CastCardSkeleton({
  className,
  variant,
}: CastCardSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn(
        "w-44 sm:w-48 shrink-0 overflow-hidden rounded-lg border border-[var(--c-line)] bg-[var(--c-surface)]",
        className
      )}
    >
      <Shimmer
        variant={variant}
        className="h-60 w-full rounded-none border-0 border-b border-[var(--c-line)]"
      />
      <div className="p-3 space-y-2">
        <Shimmer variant={variant} className="h-4 w-3/4 rounded-xs" />
        <Shimmer variant={variant} className="h-3 w-1/2 rounded-xs opacity-75" />
      </div>
    </div>
  );
}

export interface ListRowSkeletonProps {
  className?: string;
  variant?: LoadingVariant;
}

export function ListRowSkeleton({
  className,
  variant,
}: ListRowSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn("flex items-center gap-4", className)}
    >
      <Shimmer variant={variant} className="h-20 w-20 shrink-0 rounded-lg" />
      <div className="flex-1 min-w-0 space-y-2">
        <Shimmer variant={variant} className="h-4 w-44 max-w-full rounded-xs" />
        <Shimmer
          variant={variant}
          className="h-3.5 w-28 max-w-full rounded-xs opacity-75"
        />
      </div>
    </div>
  );
}

export interface PersonHeaderSkeletonProps {
  className?: string;
  variant?: LoadingVariant;
}

export function PersonHeaderSkeleton({
  className,
  variant,
}: PersonHeaderSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn("flex flex-col md:flex-row gap-10", className)}
    >
      <Shimmer
        variant={variant}
        className="w-80 h-[30rem] shrink-0 rounded-lg"
      />
      <div className="flex flex-col flex-1 gap-6">
        <Shimmer variant={variant} className="h-9 w-64 max-w-full rounded-xs" />
        <div className="space-y-3">
          <Shimmer variant={variant} className="h-6 w-28 rounded-xs" />
          <TextBlockSkeleton lines={5} variant={variant} />
        </div>
      </div>
    </div>
  );
}

export function EditorialHeroSkeleton({
  className,
  variant,
}: {
  className?: string;
  variant?: LoadingVariant;
}) {
  return (
    <section
      aria-hidden="true"
      tabIndex={-1}
      className={cn(
        "relative w-full min-h-[100svh] flex flex-col justify-end overflow-hidden bg-[var(--c-surface)] pb-12 pt-28",
        className
      )}
    >
      <Shimmer
        variant={variant}
        className="absolute inset-0 h-full w-full rounded-none border-0 opacity-60"
      />
      <div className="editorial-container relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-8 space-y-5">
          <Shimmer variant={variant} className="h-3.5 w-52 rounded-xs" />
          <div className="space-y-2.5">
            <Shimmer variant={variant} className="h-16 sm:h-24 w-11/12 rounded-xs" />
            <Shimmer variant={variant} className="h-16 sm:h-24 w-2/3 rounded-xs" />
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Shimmer variant={variant} className="h-11 w-36 rounded-xs" />
            <Shimmer variant={variant} className="h-11 w-32 rounded-xs" />
          </div>
        </div>
        <div className="lg:col-span-4 flex items-center gap-2.5 lg:justify-end">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Shimmer
              key={idx}
              variant={variant}
              className="w-18 sm:w-22 aspect-video rounded-xs shrink-0"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HorizontalStageSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="editorial-container py-16 space-y-10"
    >
      <div className="flex items-end justify-between border-b border-border pb-6">
        <div className="space-y-2">
          <Shimmer variant={variant} className="h-3.5 w-28 rounded-xs" />
          <Shimmer variant={variant} className="h-10 w-56 rounded-xs" />
        </div>
        <Shimmer variant={variant} className="h-12 w-32 rounded-xs" />
      </div>
      <div className="flex items-center gap-6 overflow-hidden py-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <PosterSkeleton
            key={idx}
            variant={variant}
            className={cn(
              "w-52 sm:w-64 shrink-0",
              idx === 2 ? "scale-105" : "opacity-75"
            )}
          />
        ))}
      </div>
    </div>
  );
}

export function RankedListSkeleton({
  rows = 8,
  variant,
}: {
  rows?: number;
  variant?: LoadingVariant;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="divide-y divide-border border-y border-border"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="grid grid-cols-12 items-center gap-4 py-5"
        >
          <Shimmer variant={variant} className="col-span-2 md:col-span-1 h-4 w-8 rounded-xs" />
          <Shimmer variant={variant} className="col-span-7 md:col-span-8 h-9 w-3/4 rounded-xs" />
          <Shimmer variant={variant} className="col-span-2 h-4 w-12 rounded-xs justify-self-end" />
          <Shimmer variant={variant} className="col-span-1 h-4 w-10 rounded-xs justify-self-end" />
        </div>
      ))}
    </div>
  );
}

export function StaggeredGridSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 py-6"
    >
      <div className="lg:col-span-4 space-y-2">
        <Shimmer variant={variant} className="h-12 w-40 rounded-xs" />
        <Shimmer variant={variant} className="h-3.5 w-24 rounded-xs" />
      </div>
      <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <PosterSkeleton
            key={idx}
            variant={variant}
            className={cn("w-full", idx % 2 === 1 ? "md:mt-10" : "")}
          />
        ))}
      </div>
    </div>
  );
}

export function MovieDetailEditorialSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div aria-hidden="true" tabIndex={-1} className="pb-20">
      <div className="relative min-h-[72svh] flex flex-col justify-end bg-[var(--c-surface)] pb-14 pt-28">
        <Shimmer
          variant={variant}
          className="absolute inset-0 h-full w-full rounded-none border-0 opacity-50"
        />
        <div className="editorial-container relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-9 space-y-4">
            <Shimmer variant={variant} className="h-4 w-28 rounded-xs" />
            <Shimmer variant={variant} className="h-16 sm:h-24 w-4/5 rounded-xs" />
            <Shimmer variant={variant} className="h-4 w-64 rounded-xs" />
            <Shimmer variant={variant} className="h-11 w-36 rounded-xs" />
          </div>
          <div className="hidden lg:block lg:col-span-3 justify-self-end -mb-28">
            <Shimmer variant={variant} className="w-48 aspect-[2/3] rounded-xs" />
          </div>
        </div>
      </div>

      <div className="editorial-container pt-24 space-y-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <FactStripSkeleton items={3} variant={variant} />
          </div>
          <div className="md:col-span-8 space-y-3">
            <TextBlockSkeleton lines={5} variant={variant} />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 border-y border-border py-8">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <Shimmer variant={variant} className="h-3 w-16 rounded-xs" />
              <Shimmer variant={variant} className="h-10 w-24 rounded-xs" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-3">
            <Shimmer variant={variant} className="h-10 w-36 rounded-xs" />
            <Shimmer variant={variant} className="h-4 w-28 rounded-xs" />
          </div>
          <div className="lg:col-span-8 grid grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Shimmer
                key={idx}
                variant={variant}
                className={cn("w-full aspect-[3/4] rounded-xs", idx % 2 === 1 ? "mt-10" : "")}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreditsLedgerSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="editorial-container pt-28 pb-20 space-y-14"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-border pb-8">
        <div className="space-y-3">
          <Shimmer variant={variant} className="h-4 w-32 rounded-xs" />
          <Shimmer variant={variant} className="h-14 w-80 max-w-full rounded-xs" />
        </div>
        <Shimmer variant={variant} className="h-5 w-44 rounded-xs" />
      </div>
      <RankedListSkeleton rows={10} variant={variant} />
    </div>
  );
}

export function PersonEditorialSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="grid grid-cols-1 lg:grid-cols-12 min-h-dvh pt-18 lg:pt-0"
    >
      <div className="lg:col-span-5">
        <Shimmer
          variant={variant}
          className="h-[64svh] lg:h-[100svh] w-full rounded-none border-0 border-r border-border"
        />
      </div>
      <div className="lg:col-span-7 px-6 sm:px-10 lg:px-14 pt-12 lg:pt-24 pb-12 space-y-12">
        <div className="space-y-2">
          <Shimmer variant={variant} className="h-3.5 w-32 rounded-xs" />
          <Shimmer variant={variant} className="h-16 sm:h-24 w-3/4 rounded-xs" />
          <Shimmer variant={variant} className="h-16 sm:h-24 w-1/2 rounded-xs" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-y border-border py-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <Shimmer variant={variant} className="h-3 w-16 rounded-xs" />
              <Shimmer variant={variant} className="h-5 w-24 rounded-xs" />
            </div>
          ))}
        </div>
        <TextBlockSkeleton lines={5} variant={variant} />
        <div className="flex gap-3 overflow-hidden pt-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Shimmer key={idx} variant={variant} className="w-36 aspect-[2/3] shrink-0 rounded-xs" />
          ))}
        </div>
        <RankedListSkeleton rows={6} variant={variant} />
      </div>
    </div>
  );
}

export function FilmographyLedgerSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="editorial-container pt-28 pb-20 space-y-10"
    >
      <div className="space-y-4 border-b border-border pb-8">
        <Shimmer variant={variant} className="h-4 w-32 rounded-xs" />
        <Shimmer variant={variant} className="h-14 w-96 max-w-full rounded-xs" />
        <div className="flex gap-3 pt-2">
          <Shimmer variant={variant} className="h-10 w-56 rounded-xs" />
          <Shimmer variant={variant} className="h-10 w-64 rounded-xs" />
        </div>
      </div>
      <RankedListSkeleton rows={10} variant={variant} />
    </div>
  );
}

export function CatalogGridSkeleton({
  variant,
  cards = 12,
}: {
  variant?: LoadingVariant;
  cards?: number;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className="editorial-container pt-28 pb-20 space-y-10"
    >
      <div className="space-y-4 border-b border-border pb-8">
        <Shimmer variant={variant} className="h-4 w-32 rounded-xs" />
        <Shimmer variant={variant} className="h-14 w-80 max-w-full rounded-xs" />
        <div className="flex flex-wrap gap-3 pt-2">
          <Shimmer variant={variant} className="h-10 w-52 rounded-xs" />
          <Shimmer variant={variant} className="h-10 w-72 rounded-xs" />
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
        {Array.from({ length: cards }).map((_, idx) => (
          <PosterSkeleton key={idx} variant={variant} className="w-full" />
        ))}
      </div>
    </div>
  );
}

export function WatchProvidersSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div aria-hidden="true" tabIndex={-1} className="space-y-4">
      <div className="flex items-center justify-between">
        <Shimmer variant={variant} className="h-4 w-40 rounded-xs" />
        <Shimmer variant={variant} className="h-9 w-48 rounded-xs" />
      </div>
      <div className="flex flex-wrap gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Shimmer key={idx} variant={variant} className="h-12 w-36 rounded-xs" />
        ))}
      </div>
    </div>
  );
}

export function SeasonsStripSkeleton({
  variant,
}: {
  variant?: LoadingVariant;
}) {
  return (
    <div aria-hidden="true" tabIndex={-1} className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Shimmer key={idx} variant={variant} className="h-10 w-24 rounded-xs" />
        ))}
      </div>
      <div className="divide-y divide-border border-y border-border">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-4">
            <Shimmer variant={variant} className="sm:col-span-3 aspect-video rounded-xs" />
            <div className="sm:col-span-9 space-y-2">
              <Shimmer variant={variant} className="h-5 w-64 rounded-xs" />
              <TextBlockSkeleton lines={2} variant={variant} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
