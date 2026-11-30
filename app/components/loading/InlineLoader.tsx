import * as React from "react";
import { cn } from "~/lib/utils";

export interface InlineLoaderProps {
  className?: string;
  label?: string;
}

const DELAYS = ["0ms", "140ms", "280ms"] as const;

export function InlineLoader({ className, label }: InlineLoaderProps) {
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "inline-flex items-end justify-center gap-[3px] h-3.5 align-middle",
        className
      )}
    >
      {DELAYS.map((delay, idx) => (
        <span
          key={idx}
          className="xrinema-inline-bar"
          style={{ animationDelay: delay }}
        />
      ))}
    </span>
  );
}
