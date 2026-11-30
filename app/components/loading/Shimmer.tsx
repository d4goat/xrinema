import * as React from "react";
import { cn } from "~/lib/utils";
import { loadingConfig, type LoadingVariant } from "./loading.config";

export interface ShimmerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: LoadingVariant;
}

const VARIANT_CLASSES: Record<LoadingVariant, string> = {
  shimmer: "xrinema-skeleton--shimmer",
  pulse: "xrinema-skeleton--pulse",
  film: "xrinema-skeleton--film",
};

export function Shimmer({
  className,
  variant = loadingConfig.variant,
  ...props
}: ShimmerProps) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      data-loading-variant={variant}
      className={cn(
        "xrinema-skeleton pointer-events-none select-none",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    />
  );
}
