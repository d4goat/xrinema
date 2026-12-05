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
import { resolveTmdbImageUrl } from "~/components/loading/loading.config";
import { useMotion } from "./MotionProvider";

export type TransitionState = "idle" | "covering" | "navigating" | "revealing";

interface TransitionContextValue {
  transitionTo: (
    href: string,
    label?: string,
    backdropPath?: string | null
  ) => void;
  getState: () => TransitionState;
  notifyHeroReady: () => void;
}

const TransitionContext = createContext<TransitionContextValue>({
  transitionTo: () => { },
  getState: () => "idle",
  notifyHeroReady: () => { },
});

function isHeroDestinationRoute(href: string): boolean {
  try {
    const parsed = new URL(href, "http://localhost");
    const parts = parsed.pathname.split("/").filter(Boolean);
    return (
      parts.length >= 2 &&
      (parts[0] === "movie" || parts[0] === "tv") &&
      parts[3] !== "cast"
    );
  } catch {
    return false;
  }
}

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
      return "Xrinema Home";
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
  const [backdropPath, setBackdropPath] = useState<string | null>(null);
  const [backdropLoaded, setBackdropLoaded] = useState(false);

  const stateRef = useRef<TransitionState>("idle");
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropLayerRef = useRef<HTMLDivElement | null>(null);
  const backdropImgRef = useRef<HTMLImageElement | null>(null);
  const labelRef = useRef<HTMLParagraphElement | null>(null);
  const metaRef = useRef<HTMLParagraphElement | null>(null);
  const activeTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const heroWaitCancelRef = useRef<(() => void) | null>(null);
  const heroReadyCallbackRef = useRef<(() => void) | null>(null);
  const pendingBackdropRef = useRef<string | null>(null);
  const scrollLockedRef = useRef(false);
  const isInitialMountRef = useRef(true);
  const pendingTargetHashRef = useRef<string>("");

  const backdropThumbUrl = useMemo(
    () => (backdropPath ? resolveTmdbImageUrl(backdropPath, "thumb") : null),
    [backdropPath]
  );
  const backdropFullUrl = useMemo(
    () => (backdropPath ? resolveTmdbImageUrl(backdropPath, "backdrop") : null),
    [backdropPath]
  );
  const isBackdropMode = Boolean(backdropFullUrl);

  useEffect(() => {
    const img = backdropImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setBackdropLoaded(true);
    }
  }, [backdropFullUrl]);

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

  const cancelPendingHeroWait = useCallback(() => {
    if (heroWaitCancelRef.current) {
      heroWaitCancelRef.current();
      heroWaitCancelRef.current = null;
    }
    heroReadyCallbackRef.current = null;
  }, []);

  const notifyHeroReady = useCallback(() => {
    if (heroReadyCallbackRef.current) {
      const cb = heroReadyCallbackRef.current;
      heroReadyCallbackRef.current = null;
      cb();
    }
  }, []);

  const setState = useCallback((next: TransitionState, detail?: string) => {
    const prev = stateRef.current;
    stateRef.current = next;
    logMotionDebug("transition", `${prev} -> ${next}${detail ? ` (${detail})` : ""}`);
  }, []);

  const resetCurtainHidden = useCallback(() => {
    cancelPendingHeroWait();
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
      const chromeNodes = panel.querySelectorAll<HTMLElement>("[data-curtain-chrome]");
      if (chromeNodes.length > 0) {
        gsap.set(chromeNodes, { clearProps: "opacity,visibility,transform" });
      }
    }
    if (labelRef.current || metaRef.current) {
      gsap.set([labelRef.current, metaRef.current].filter(Boolean), {
        clearProps: "opacity,visibility,transform",
      });
    }
    if (backdropLayerRef.current) {
      gsap.set(backdropLayerRef.current, { clearProps: "top,height,opacity,transform" });
    }
    if (backdropImgRef.current) {
      gsap.set(backdropImgRef.current, { clearProps: "transform,opacity" });
    }
    pendingBackdropRef.current = null;
    setBackdropPath(null);
    setBackdropLoaded(false);
  }, [cancelPendingHeroWait]);

  // Initialize hidden overlay state on mount + handle browser popstate safely.
  useEffect(() => {
    if (typeof window === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);
    resetCurtainHidden();

    const handlePopState = () => {
      clearSafetyTimer();
      cancelPendingHeroWait();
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
      cancelPendingHeroWait();
      activeTimelineRef.current?.kill();
      ensureScrollUnlocked();
    };
  }, [
    cancelPendingHeroWait,
    clearSafetyTimer,
    ensureScrollUnlocked,
    resetCurtainHidden,
    setState,
  ]);

  const playReveal = useCallback(
    (kind: "full" | "pop" | "backdrop") => {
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
          .set(curtain, { autoAlpha: 1, pointerEvents: "auto" })
          .set(curtain, { pointerEvents: "none" })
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

      if (kind === "backdrop") {
        const heroEl = document.querySelector<HTMLElement>("[data-hero-backdrop]");
        const heroRect = heroEl?.getBoundingClientRect();
        const layer = backdropLayerRef.current;

        if (heroEl && heroRect && heroRect.height >= 120 && layer) {
          const top = Math.max(0, Math.round(heroRect.top));
          const right = Math.max(0, Math.round(window.innerWidth - heroRect.right));
          const bottom = Math.max(0, Math.round(window.innerHeight - heroRect.bottom));
          const left = Math.max(0, Math.round(heroRect.left));
          const chromeNodes = panel.querySelectorAll<HTMLElement>("[data-curtain-chrome]");

          const tl = gsap
            .timeline({
              onComplete: () => {
                resetCurtainHidden();
                ensureScrollUnlocked();
                refreshScrollTrigger();
                setState("idle", "backdrop morph complete");
                window.dispatchEvent(new CustomEvent("xrinema:page-enter"));
                if (window.location.hash) {
                  window.dispatchEvent(new CustomEvent("xrinema:scroll-hash"));
                }
              },
            })
            .set(curtain, { autoAlpha: 1, pointerEvents: "none" })
            .to(
              chromeNodes,
              {
                y: -14,
                autoAlpha: 0,
                duration: 0.22,
                stagger: 0.03,
                ease: MOTION_EASE.soft,
              },
              0
            )
            .fromTo(
              panel,
              { clipPath: "inset(0px 0px 0px 0px)", opacity: 1 },
              {
                clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px)`,
                duration: 0.56,
                ease: MOTION_EASE.inOut,
              },
              0.04
            )
            .fromTo(
              layer,
              { top: 0, height: window.innerHeight },
              {
                top,
                height: Math.round(heroRect.height),
                duration: 0.56,
                ease: MOTION_EASE.inOut,
              },
              0.04
            );

          if (backdropImgRef.current) {
            tl.fromTo(
              backdropImgRef.current,
              { scale: 1.06 },
              { scale: 1.09, duration: 0.56, ease: MOTION_EASE.inOut },
              0.04
            );
          }

          tl.to(
            panel,
            {
              opacity: 0,
              duration: 0.28,
              ease: "power2.out",
            },
            0.44
          );

          activeTimelineRef.current = tl;
          return;
        }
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
    (href: string, explicitLabel?: string, backdropPathArg?: string | null) => {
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

      const isReduced = reducedMotion || prefersReducedMotion();
      const useBackdrop =
        !isReduced &&
          Boolean(backdropPathArg) &&
          isHeroDestinationRoute(targetFull)
          ? (backdropPathArg ?? null)
          : null;

      pendingBackdropRef.current = useBackdrop;
      setBackdropPath(useBackdrop);
      setBackdropLoaded(false);

      if (useBackdrop) {
        const preloadUrl = resolveTmdbImageUrl(useBackdrop, "backdrop");
        if (preloadUrl) {
          const pre = new Image();
          pre.src = preloadUrl;
        }
      }

      const curtain = curtainRef.current;
      const panel = panelRef.current;
      if (!curtain || !panel) {
        navigate(targetFull);
        return;
      }

      activeTimelineRef.current?.kill();
      clearSafetyTimer();
      cancelPendingHeroWait();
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

      const chromeNodes = panel.querySelectorAll<HTMLElement>("[data-curtain-chrome]");
      activeTimelineRef.current = gsap
        .timeline({ onComplete: triggerNavigation })
        .set(curtain, { autoAlpha: 1, pointerEvents: "auto" })
        .set(chromeNodes, { autoAlpha: 1, y: 0 })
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
      cancelPendingHeroWait,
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
    cancelPendingHeroWait();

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
        if (pendingBackdropRef.current && !reducedMotion && !prefersReducedMotion()) {
          let cancelled = false;
          let fallbackTimer: number | null = null;
          let imgTimer: number | null = null;
          let finishRaf: number | null = null;

          const startBackdropReveal = () => {
            if (cancelled) return;
            cancelled = true;
            if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
            if (imgTimer !== null) window.clearTimeout(imgTimer);
            heroWaitCancelRef.current = null;
            heroReadyCallbackRef.current = null;
            playReveal("backdrop");
          };

          const waitForHeroImageThenReveal = () => {
            if (cancelled) return;
            window.requestAnimationFrame(() => {
              if (cancelled) return;
              const heroEl = document.querySelector<HTMLElement>("[data-hero-backdrop]");
              if (!heroEl) {
                startBackdropReveal();
                return;
              }
              const heroImg = heroEl.querySelector<HTMLImageElement>(
                "img:not([aria-hidden='true'])"
              );
              const settleAndReveal = () => {
                finishRaf = window.requestAnimationFrame(() => startBackdropReveal());
              };

              if (!heroImg || (heroImg.complete && heroImg.naturalWidth > 0)) {
                settleAndReveal();
                return;
              }

              // Wait briefly so TmdbImage w1280 finishes decode & crossfade before morphing.
              imgTimer = window.setTimeout(settleAndReveal, 450);
              if (typeof heroImg.decode === "function") {
                heroImg.decode().then(settleAndReveal, settleAndReveal);
              } else {
                heroImg.addEventListener("load", settleAndReveal, { once: true });
                heroImg.addEventListener("error", settleAndReveal, { once: true });
              }
            });
          };

          heroWaitCancelRef.current = () => {
            cancelled = true;
            if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
            if (imgTimer !== null) window.clearTimeout(imgTimer);
            if (finishRaf !== null) window.cancelAnimationFrame(finishRaf);
          };

          if (document.querySelector("[data-hero-backdrop]")) {
            waitForHeroImageThenReveal();
          } else {
            heroReadyCallbackRef.current = waitForHeroImageThenReveal;
            fallbackTimer = window.setTimeout(startBackdropReveal, 1600);
          }
          return;
        }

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
      cancelPendingHeroWait();
    };
  }, [
    location.key,
    location.hash,
    navigationType,
    reducedMotion,
    cancelPendingHeroWait,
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
    () => ({ transitionTo, getState, notifyHeroReady }),
    [transitionTo, getState, notifyHeroReady]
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
        <div
          ref={panelRef}
          data-curtain-mode={isBackdropMode ? "backdrop" : "solid"}
          className={`xrinema-curtain__panel ${isBackdropMode ? "!bg-[#0A0A0A] !text-[#EDEBE6]" : ""
            }`}
        >
          {isBackdropMode && (
            <div
              ref={backdropLayerRef}
              className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#0A0A0A]"
            >
              {backdropThumbUrl && !backdropLoaded && (
                <img
                  src={backdropThumbUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover scale-110 blur-md opacity-70"
                />
              )}
              {backdropFullUrl && (
                <img
                  ref={backdropImgRef}
                  src={backdropFullUrl}
                  alt=""
                  onLoad={() => setBackdropLoaded(true)}
                  className={`h-full w-full object-cover scale-[1.06] transition-opacity duration-300 ${backdropLoaded ? "opacity-100" : "opacity-0"
                    }`}
                />
              )}
              <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/55 to-[#0A0A0A]/75" />
            </div>
          )}

          <div
            data-curtain-chrome
            className={`relative z-10 flex items-center justify-between border-b pb-4 ${isBackdropMode ? "border-[#EDEBE6]/20" : "border-[#0A0A0A]/20"
              }`}
          >
            <span className="font-mono-meta text-[11px]">XRINEMA</span>
            <span className="font-mono-meta text-[11px]">
              {isBackdropMode ? "Scene Projection" : "Reel Transition"}
            </span>
          </div>

          <div data-curtain-chrome className="relative z-10 my-auto py-8">
            <p
              ref={metaRef}
              className={`font-mono-meta mb-3 text-[11px] ${isBackdropMode ? "text-[#EDEBE6]/75" : "text-[#0A0A0A]/80"
                }`}
            >
              Loading Destination
            </p>
            <p
              ref={labelRef}
              className="font-display text-[clamp(3rem,9vw,7.5rem)] leading-[0.86] tracking-tight"
            >
              {destinationLabel}
            </p>
          </div>

          <div
            data-curtain-chrome
            className={`relative z-10 flex items-center justify-between border-t pt-4 ${isBackdropMode ? "border-[#EDEBE6]/20" : "border-[#0A0A0A]/20"
              }`}
          >
            <span className="font-mono-meta text-[11px]">
              35MM Projection Gate
            </span>
            <span className="font-mono-meta text-[11px]">Stand By</span>
          </div>
        </div>
      </div>
    </TransitionContext.Provider>
  );
}

export function usePageTransition() {
  return useContext(TransitionContext);
}
