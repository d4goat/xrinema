export const MOTION_EASE = {
  /** Primary heavyweight entrance deceleration */
  out: "expo.out",
  /** Curtain wipes, preloader panels, and fullscreen menu transitions */
  inOut: "expo.inOut",
  /** Interactive hover, magnetic lean, and UI controls */
  soft: "power3.out",
  /** Scrubbed scroll timelines */
  scrub: "none",
} as const;

export const MOTION_DURATION = {
  hover: 0.35,
  ui: 0.45,
  entrance: 0.9,
  entranceSlow: 1.15,
  curtainLeave: 0.42,
  curtainEnter: 0.55,
  preloaderMin: 1.8,
  preloaderMax: 4.0,
  reducedFade: 0.2,
  preloaderReducedMax: 0.45,
} as const;

export const MOTION_STAGGER = {
  lines: 0.08,
  words: 0.035,
  chars: 0.02,
  items: 0.06,
} as const;

export const MOTION_SCROLL = {
  lenisLerp: 0.09,
  wheelMultiplier: 1,
  touchMultiplier: 1.2,
  triggerStart: "top 86%",
} as const;

export const CSS_EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
export const PRELOADER_STORAGE_KEY = "xrinema-preloader-seen";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isFinePointer(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 767px)").matches;
}

export function isMotionDebugEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("debug") === "motion";
  } catch {
    return false;
  }
}

export function isPreloaderForced(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("preloader") === "force";
  } catch {
    return false;
  }
}

export function logMotionDebug(scope: string, message: string, detail?: unknown): void {
  if (!isMotionDebugEnabled()) return;
  if (detail !== undefined) {
    console.log(`[motion:${scope}] ${message}`, detail);
  } else {
    console.log(`[motion:${scope}] ${message}`);
  }
}
