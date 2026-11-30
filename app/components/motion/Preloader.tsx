import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  isPreloaderForced,
  logMotionDebug,
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_STAGGER,
  PRELOADER_STORAGE_KEY,
} from "~/lib/motion";
import { useMotion } from "./MotionProvider";

const BRAND_LETTERS = ["X", "R", "I", "N", "E", "M", "A"] as const;

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function getHeroImagePromise(): Promise<void> {
  const heroImg =
    document.querySelector<HTMLImageElement>("img[fetchpriority='high']") ||
    document.querySelector<HTMLImageElement>("main img");

  if (!heroImg) return Promise.resolve();
  if (heroImg.complete && heroImg.naturalWidth > 0) return Promise.resolve();

  if (typeof heroImg.decode === "function") {
    return heroImg.decode().catch(() => {});
  }

  return new Promise((resolve) => {
    const done = () => {
      heroImg.removeEventListener("load", done);
      heroImg.removeEventListener("error", done);
      resolve();
    };
    heroImg.addEventListener("load", done, { once: true });
    heroImg.addEventListener("error", done, { once: true });
  });
}

export function Preloader() {
  const { lockScroll, unlockScroll, reducedMotion } = useMotion();
  const [hidden, setHidden] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const topPanelRef = useRef<HTMLDivElement | null>(null);
  const bottomPanelRef = useRef<HTMLDivElement | null>(null);
  const seamRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const countRef = useRef<HTMLSpanElement | null>(null);
  const lettersRef = useRef<(HTMLSpanElement | null)[]>([]);
  const statusRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const root = rootRef.current;
    if (!root) return;

    const forced = isPreloaderForced();
    const skipAttr = document.documentElement.dataset.preloader === "skip";
    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem(PRELOADER_STORAGE_KEY) === "1";
    } catch {
      alreadySeen = false;
    }

    if (!forced && (skipAttr || alreadySeen)) {
      document.documentElement.dataset.preloader = "skip";
      setHidden(true);
      logMotionDebug("preloader", "skipped via sessionStorage guard");
      return;
    }

    document.documentElement.dataset.preloader = "active";
    let cancelled = false;
    let locked = false;
    let exitTimeline: gsap.core.Timeline | null = null;
    let letterTween: gsap.core.Tween | null = null;
    let tickHandler: (() => void) | null = null;

    const ensureLocked = () => {
      if (!locked) {
        lockScroll();
        locked = true;
      }
    };

    const ensureUnlocked = () => {
      if (locked) {
        unlockScroll();
        locked = false;
      }
    };

    const markSeenAndComplete = () => {
      try {
        window.sessionStorage.setItem(PRELOADER_STORAGE_KEY, "1");
      } catch {
        // Ignore restricted storage errors.
      }
      document.documentElement.dataset.preloader = "done";
      ensureUnlocked();
      setHidden(true);
      window.dispatchEvent(new CustomEvent("xrinema:preloader-done"));
      logMotionDebug("preloader", "done -> sessionStorage flag written, scroll unlocked");
    };

    ensureLocked();
    logMotionDebug("preloader", reducedMotion ? "starting (reduced motion)" : "starting");

    if (reducedMotion) {
      const fontsReady = document.fonts?.ready?.catch(() => {}) ?? Promise.resolve();
      const imageReady = getHeroImagePromise();

      Promise.race([
        Promise.all([fontsReady, imageReady]),
        waitMs(MOTION_DURATION.preloaderReducedMax * 1000),
      ]).then(() => {
        if (cancelled) return;
        if (countRef.current) countRef.current.textContent = "100";
        exitTimeline = gsap.timeline({
          onComplete: () => {
            if (!cancelled) markSeenAndComplete();
          },
        });
        exitTimeline.to(root, {
          autoAlpha: 0,
          duration: MOTION_DURATION.reducedFade,
          ease: "power2.out",
        });
      });

      return () => {
        cancelled = true;
        exitTimeline?.kill();
        ensureUnlocked();
      };
    }

    // Set initial non-skipped visual states cleanly via GSAP
    const letterEls = lettersRef.current.filter((el): el is HTMLSpanElement => el !== null);
    gsap.set(root, { autoAlpha: 1 });
    gsap.set([topPanelRef.current, bottomPanelRef.current], { yPercent: 0 });
    gsap.set(seamRef.current, { scaleX: 0, autoAlpha: 1 });
    gsap.set(contentRef.current, { autoAlpha: 1 });
    gsap.set(letterEls, { yPercent: 115 });

    letterTween = gsap.to(letterEls, {
      yPercent: 0,
      duration: 0.7,
      stagger: 0.045,
      ease: MOTION_EASE.out,
      delay: 0.06,
      clearProps: "willChange",
    });

    const fontsTask = document.fonts?.ready?.catch(() => {}) ?? Promise.resolve();
    const heroTask = getHeroImagePromise();
    const tasks = [fontsTask, heroTask];
    let completedTasks = 0;

    const targetProgress = { value: 18 };
    const shownProgress = { value: 0 };

    tasks.forEach((task) => {
      task.then(() => {
        if (cancelled) return;
        completedTasks += 1;
        targetProgress.value = (completedTasks / tasks.length) * 100;
        if (statusRef.current) {
          statusRef.current.textContent =
            completedTasks < tasks.length ? "Syncing Frames" : "Gate Ready";
        }
      });
    });

    const startedAt = performance.now();
    const minMs = MOTION_DURATION.preloaderMin * 1000;
    const maxMs = MOTION_DURATION.preloaderMax * 1000;
    let exitStarted = false;

    const runExit = () => {
      if (exitStarted || cancelled) return;
      exitStarted = true;
      logMotionDebug("preloader", "exiting -> split-panel wipe");
      window.dispatchEvent(new CustomEvent("xrinema:preloader-exit"));

      exitTimeline = gsap.timeline({
        onComplete: () => {
          if (!cancelled) {
            markSeenAndComplete();
          }
        },
      });

      exitTimeline
        .to(letterEls, {
          yPercent: -115,
          duration: 0.42,
          stagger: MOTION_STAGGER.chars,
          ease: MOTION_EASE.inOut,
        })
        .to(
          contentRef.current,
          {
            autoAlpha: 0,
            duration: 0.3,
            ease: "power2.out",
          },
          "-=0.28"
        )
        .to(
          seamRef.current,
          {
            autoAlpha: 0,
            duration: 0.2,
          },
          "-=0.15"
        )
        .to(
          topPanelRef.current,
          {
            yPercent: -104,
            duration: 0.65,
            ease: MOTION_EASE.inOut,
          },
          "-=0.18"
        )
        .to(
          bottomPanelRef.current,
          {
            yPercent: 104,
            duration: 0.65,
            ease: MOTION_EASE.inOut,
          },
          "<"
        );
    };

    tickHandler = () => {
      if (cancelled || exitStarted) return;

      const elapsedMs = performance.now() - startedAt;
      const minFraction = Math.min(1, elapsedMs / minMs);
      const timeCap = minFraction * 100;
      const forcedMax = elapsedMs >= maxMs;

      const goal = forcedMax ? 100 : Math.min(targetProgress.value, timeCap);
      shownProgress.value += (goal - shownProgress.value) * 0.16;

      if ((goal >= 100 || forcedMax) && elapsedMs >= minMs && shownProgress.value > 98.5) {
        shownProgress.value = 100;
      }

      const rounded = Math.min(100, Math.round(shownProgress.value));
      if (countRef.current) {
        countRef.current.textContent = String(rounded).padStart(3, "0");
      }
      if (seamRef.current) {
        seamRef.current.style.transform = `scaleX(${shownProgress.value / 100})`;
      }

      if (shownProgress.value >= 100 && elapsedMs >= minMs) {
        if (tickHandler) {
          gsap.ticker.remove(tickHandler);
          tickHandler = null;
        }
        runExit();
      }
    };

    gsap.ticker.add(tickHandler);

    // Hard safety cap so preloader can never hang beyond 4s under any circumstance.
    const hardTimer = window.setTimeout(() => {
      if (!cancelled && !exitStarted) {
        if (tickHandler) {
          gsap.ticker.remove(tickHandler);
          tickHandler = null;
        }
        if (countRef.current) countRef.current.textContent = "100";
        if (seamRef.current) seamRef.current.style.transform = "scaleX(1)";
        logMotionDebug("preloader", "hard max timeout reached -> forcing exit");
        runExit();
      }
    }, maxMs);

    return () => {
      cancelled = true;
      window.clearTimeout(hardTimer);
      if (tickHandler) {
        gsap.ticker.remove(tickHandler);
        tickHandler = null;
      }
      letterTween?.kill();
      exitTimeline?.kill();
      ensureUnlocked();
    };
  }, [lockScroll, unlockScroll, reducedMotion]);

  return (
    <div
      ref={rootRef}
      id="xrinema-preloader"
      role="status"
      aria-label="Loading Xrinema"
      hidden={hidden}
      aria-hidden={hidden || undefined}
      className="xrinema-preloader"
    >
      <div
        ref={topPanelRef}
        className="xrinema-preloader__panel xrinema-preloader__panel--top"
        aria-hidden="true"
      />
      <div
        ref={bottomPanelRef}
        className="xrinema-preloader__panel xrinema-preloader__panel--bottom"
        aria-hidden="true"
      />
      <div ref={seamRef} className="xrinema-preloader__seam" aria-hidden="true" />

      <div
        ref={contentRef}
        className="relative z-10 flex h-full w-full flex-col justify-between p-[var(--gutter)]"
      >
        <div className="flex items-center justify-between">
          <span className="font-mono-meta text-[11px] text-[#A39E93]">
            Projection Room
          </span>
          <span ref={statusRef} className="font-mono-meta text-[11px] text-[#A39E93]">
            Calibrating Gate
          </span>
        </div>

        <div className="flex flex-col items-start gap-4 md:flex-row md:items-end md:justify-between">
          <div
            className="flex overflow-hidden font-display text-[clamp(4rem,15vw,12rem)] leading-[0.84] tracking-[-0.04em] text-[#EDEBE6]"
            aria-hidden="true"
          >
            {BRAND_LETTERS.map((letter, idx) => (
              <span key={idx} className="inline-block overflow-hidden">
                <span
                  ref={(el) => {
                    lettersRef.current[idx] = el;
                  }}
                  className="inline-block will-change-transform"
                >
                  {letter}
                </span>
              </span>
            ))}
          </div>

          <div className="flex items-baseline gap-3 self-end">
            <span className="font-mono-meta text-[11px] text-[#FF4D2E]">
              Reel Sync
            </span>
            <span
              ref={countRef}
              className="font-display text-[clamp(3rem,8vw,6.5rem)] leading-[0.85] tabular-nums text-[#EDEBE6]"
            >
              000
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/15 pt-4">
          <span className="font-mono-meta text-[11px] text-[#A39E93]">
            35MM Editorial Archive
          </span>
          <span className="font-mono-meta text-[11px] text-[#A39E93]">
            TMDB Proxy Active
          </span>
        </div>
      </div>
    </div>
  );
}
