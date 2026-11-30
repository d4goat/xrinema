import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  logMotionDebug,
  MOTION_DURATION,
  MOTION_EASE,
  prefersReducedMotion,
} from "~/lib/motion";
import { useMotion } from "./MotionProvider";

export type TransitionState = "idle" | "covering" | "navigating" | "revealing";

interface TransitionContextValue {
  transitionTo: (href: string, label?: string) => void;
  getState: () => TransitionState;
}

const TransitionContext = createContext<TransitionContextValue>({
  transitionTo: () => {},
  getState: () => "idle",
});

function deriveDestinationLabel(href: string, explicitLabel?: string): string {
  if (explicitLabel && explicitLabel.trim().length > 0) {
    return explicitLabel.trim();
  }

  try {
    const parsed = new URL(href, "http://localhost");
    const path = parsed.pathname;

    if (path === "/") {
      if (parsed.hash === "#trending") return "Trending Slate";
      if (parsed.hash === "#top-rated") return "Top Rated Archive";
      if (parsed.hash === "#upcoming") return "Upcoming Releases";
      return "Xrinema Index";
    }

    const parts = path.split("/").filter(Boolean);
    if (parts[0] === "search") return "Search Archive";
    if (parts[0] === "discover") return "Discover Catalog";
    if (parts[0] === "movie" || parts[0] === "tv") {
      if (parts[3] === "cast") return "Full Credits";
      if (parts[2]) return decodeURIComponent(parts[2]);
      return parts[0] === "tv" ? "Series Dossier" : "Feature Dossier";
    }

    if (parts[0] === "person") {
      const personName = parsed.searchParams.get("name");
      if (parts[2] === "more-movie") {
        return personName ? `${personName} Filmography` : "Filmography";
      }
      if (personName) return personName;
      return "Person Dossier";
    }
  } catch {
    // Fallback below
  }

  return "Xrinema";
}

export function TransitionProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const {
    lockScroll,
    unlockScroll,
    scrollToTopImmediate,
    killAllScrollTriggers,
    refreshScrollTrigger,
    reducedMotion,
  } = useMotion();

  const [destinationLabel, setDestinationLabel] = useState("Xrinema");

  const stateRef = useRef<TransitionState>("idle");
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLParagraphElement | null>(null);
  const metaRef = useRef<HTMLParagraphElement | null>(null);
  const activeTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const scrollLockedRef = useRef(false);
  const isInitialMountRef = useRef(true);
  const pendingTargetHashRef = useRef<string>("");

  const ensureScrollLocked = useCallback(() => {
    if (!scrollLockedRef.current) {
      lockScroll();
      scrollLockedRef.current = true;
    }
  }, [lockScroll]);

  const ensureScrollUnlocked = useCallback(() => {
    if (scrollLockedRef.current) {
      unlockScroll();
      scrollLockedRef.current = false;
    }
  }, [unlockScroll]);

  const clearSafetyTimer = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const setState = useCallback((next: TransitionState, detail?: string) => {
    const prev = stateRef.current;
    stateRef.current = next;
    logMotionDebug("transition", `${prev} -> ${next}${detail ? ` (${detail})` : ""}`);
  }, []);

  const resetCurtainHidden = useCallback(() => {
    const curtain = curtainRef.current;
    const panel = panelRef.current;
    if (curtain) {
      gsap.set(curtain, { autoAlpha: 0, pointerEvents: "none" });
    }
    if (panel) {
      gsap.set(panel, {
        clipPath: "inset(100% 0% 0% 0%)",
        opacity: 1,
      });
    }
  }, []);

  // Initialize hidden overlay state on mount + handle browser popstate safely.
  useEffect(() => {
    if (typeof window === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);
    resetCurtainHidden();

    const handlePopState = () => {
      clearSafetyTimer();
      activeTimelineRef.current?.kill();
      activeTimelineRef.current = null;
      ensureScrollUnlocked();

      // If a forward transition was interrupted mid-flight by browser Back/Forward, clear immediately.
      if (stateRef.current === "covering" || stateRef.current === "navigating") {
        resetCurtainHidden();
        setState("idle", "popstate interrupted");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      clearSafetyTimer();
      activeTimelineRef.current?.kill();
      ensureScrollUnlocked();
    };
  }, [clearSafetyTimer, ensureScrollUnlocked, resetCurtainHidden, setState]);

  const playReveal = useCallback(
    (kind: "full" | "pop") => {
      const curtain = curtainRef.current;
      const panel = panelRef.current;
      if (!curtain || !panel) {
        ensureScrollUnlocked();
        setState("idle", "no curtain node");
        return;
      }

      activeTimelineRef.current?.kill();
      setState("revealing", kind);

      const isReduced = reducedMotion || prefersReducedMotion();

      if (isReduced) {
        activeTimelineRef.current = gsap
          .timeline({
            onComplete: () => {
              resetCurtainHidden();
              ensureScrollUnlocked();
              setState("idle", "reduced complete");
              window.dispatchEvent(new CustomEvent("xrinema:page-enter"));
              if (window.location.hash) {
                window.dispatchEvent(new CustomEvent("xrinema:scroll-hash"));
              }
            },
          })
          .set(curtain, { pointerEvents: "none" })
          .to(panel, {
            opacity: 0,
            duration: MOTION_DURATION.reducedFade,
            ease: "power2.out",
          });
        return;
      }

      if (kind === "pop") {
        // Browser back/forward: no cover-first, short reveal settle only so overlay never gets stuck.
        activeTimelineRef.current = gsap
          .timeline({
            onComplete: () => {
              resetCurtainHidden();
              ensureScrollUnlocked();
              refreshScrollTrigger();
              setState("idle", "pop reveal complete");
              window.dispatchEvent(new CustomEvent("xrinema:page-enter"));
            },
          })
          .set(curtain, { autoAlpha: 1, pointerEvents: "none" })
          .fromTo(
            panel,
            { clipPath: "inset(0% 0% 88% 0%)", opacity: 0.9 },
            {
              clipPath: "inset(0% 0% 100% 0%)",
              opacity: 0,
              duration: 0.35,
              ease: MOTION_EASE.out,
            }
          );
        return;
      }

      activeTimelineRef.current = gsap
        .timeline({
          onComplete: () => {
            resetCurtainHidden();
            ensureScrollUnlocked();
            refreshScrollTrigger();
            setState("idle", "reveal complete");
            window.dispatchEvent(new CustomEvent("xrinema:page-enter"));
            if (window.location.hash) {
              window.dispatchEvent(new CustomEvent("xrinema:scroll-hash"));
            }
          },
        })
        .set(curtain, { autoAlpha: 1, pointerEvents: "none" })
        .to(
          [labelRef.current, metaRef.current],
          {
            yPercent: -35,
            autoAlpha: 0,
            duration: 0.25,
            ease: MOTION_EASE.soft,
          },
          0
        )
        .fromTo(
          panel,
          { clipPath: "inset(0% 0% 0% 0%)" },
          {
            clipPath: "inset(0% 0% 100% 0%)",
            duration: MOTION_DURATION.curtainEnter,
            ease: MOTION_EASE.inOut,
          },
          0.08
        );
    },
    [ensureScrollUnlocked, reducedMotion, refreshScrollTrigger, resetCurtainHidden, setState]
  );

  const transitionTo = useCallback(
    (href: string, explicitLabel?: string) => {
      if (typeof window === "undefined") return;

      if (stateRef.current !== "idle") {
        logMotionDebug("transition", `ignored click while state=${stateRef.current}`);
        return;
      }

      const targetUrl = new URL(href, window.location.origin);
      const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const targetFull = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;

      if (targetFull === currentFull) {
        logMotionDebug("transition", "same URL ignored", targetFull);
        return;
      }

      const nextLabel = deriveDestinationLabel(targetFull, explicitLabel);
      setDestinationLabel(nextLabel);
      pendingTargetHashRef.current = targetUrl.hash;

      const curtain = curtainRef.current;
      const panel = panelRef.current;
      if (!curtain || !panel) {
        navigate(targetFull);
        return;
      }

      activeTimelineRef.current?.kill();
      clearSafetyTimer();
      ensureScrollLocked();
      setState("covering", targetFull);

      const triggerNavigation = () => {
        killAllScrollTriggers();
        setState("navigating", targetFull);
        navigate(targetFull);

        // Safety net: if location.key doesn't update within 1.5s, force reveal + warn.
        safetyTimerRef.current = window.setTimeout(() => {
          if (stateRef.current === "navigating") {
            console.warn(
              `[TransitionProvider] No location change detected within 1500ms for "${targetFull}". Forcing reveal.`
            );
            playReveal("full");
          }
        }, 1500);
      };

      const isReduced = reducedMotion || prefersReducedMotion();

      if (isReduced) {
        activeTimelineRef.current = gsap
          .timeline({ onComplete: triggerNavigation })
          .set(curtain, { autoAlpha: 1, pointerEvents: "auto" })
          .set(panel, { clipPath: "inset(0% 0% 0% 0%)", opacity: 0 })
          .set([labelRef.current, metaRef.current], { autoAlpha: 1, yPercent: 0 })
          .to(panel, {
            opacity: 1,
            duration: MOTION_DURATION.reducedFade,
            ease: "power2.out",
          });
        return;
      }

      activeTimelineRef.current = gsap
        .timeline({ onComplete: triggerNavigation })
        .set(curtain, { autoAlpha: 1, pointerEvents: "auto" })
        .fromTo(
          panel,
          { clipPath: "inset(100% 0% 0% 0%)", opacity: 1 },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: MOTION_DURATION.curtainLeave,
            ease: MOTION_EASE.inOut,
          }
        )
        .fromTo(
          [metaRef.current, labelRef.current],
          { autoAlpha: 0, yPercent: 30 },
          {
            autoAlpha: 1,
            yPercent: 0,
            duration: 0.32,
            stagger: 0.05,
            ease: MOTION_EASE.out,
          },
          "-=0.28"
        );
    },
    [
      clearSafetyTimer,
      ensureScrollLocked,
      killAllScrollTriggers,
      navigate,
      playReveal,
      reducedMotion,
      setState,
    ]
  );

  // Trigger reveal and scroll/ScrollTrigger lifecycle on route location.key change.
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }

    clearSafetyTimer();

    const rafId = window.requestAnimationFrame(() => {
      if (navigationType !== "POP" && !pendingTargetHashRef.current && !location.hash) {
        scrollToTopImmediate();
        logMotionDebug("scroll", "reset to top (immediate) on route change");
      } else if (navigationType === "POP") {
        // On browser back/forward, refresh triggers without forced cover.
        logMotionDebug("scroll", "popstate route swap");
      }

      pendingTargetHashRef.current = "";
      refreshScrollTrigger();

      if (stateRef.current === "navigating" || stateRef.current === "covering") {
        playReveal("full");
      } else if (navigationType === "POP") {
        playReveal("pop");
      } else {
        // Direct programmatic navigate outside TransitionLink: ensure no stuck state/scroll lock.
        ensureScrollUnlocked();
        resetCurtainHidden();
        setState("idle", "external navigation");
        window.dispatchEvent(new CustomEvent("xrinema:page-enter"));
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    location.key,
    location.hash,
    navigationType,
    clearSafetyTimer,
    scrollToTopImmediate,
    refreshScrollTrigger,
    playReveal,
    ensureScrollUnlocked,
    resetCurtainHidden,
    setState,
  ]);

  const getState = useCallback(() => stateRef.current, []);

  const value = useMemo<TransitionContextValue>(
    () => ({ transitionTo, getState }),
    [transitionTo, getState]
  );

  return (
    <TransitionContext.Provider value={value}>
      {children}
      <div
        ref={curtainRef}
        id="xrinema-curtain"
        className="xrinema-curtain"
        aria-hidden="true"
      >
        <div ref={panelRef} className="xrinema-curtain__panel">
          <div className="flex items-center justify-between border-b border-[#0A0A0A]/20 pb-4">
            <span className="font-mono-meta text-[11px] text-[#0A0A0A]">
              XRINEMA
            </span>
            <span className="font-mono-meta text-[11px] text-[#0A0A0A]">
              Reel Transition
            </span>
          </div>

          <div className="my-auto py-8">
            <p
              ref={metaRef}
              className="font-mono-meta mb-3 text-[11px] text-[#0A0A0A]/80"
            >
              Loading Destination
            </p>
            <p
              ref={labelRef}
              className="font-display text-[clamp(3rem,9vw,7.5rem)] leading-[0.86] tracking-tight text-[#0A0A0A]"
            >
              {destinationLabel}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-[#0A0A0A]/20 pt-4">
            <span className="font-mono-meta text-[11px] text-[#0A0A0A]">
              35MM Projection Gate
            </span>
            <span className="font-mono-meta text-[11px] text-[#0A0A0A]">
              Stand By
            </span>
          </div>
        </div>
      </div>
    </TransitionContext.Provider>
  );
}

export function usePageTransition() {
  return useContext(TransitionContext);
}
