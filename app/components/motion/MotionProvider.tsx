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
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { MOTION_SCROLL, prefersReducedMotion } from "~/lib/motion";

type ScrollDirection = "up" | "down";

interface MotionContextValue {
  lenis: Lenis | null;
  reducedMotion: boolean;
  scrollDirection: ScrollDirection;
  isScrolled: boolean;
  isScrollLocked: boolean;
  lockScroll: () => void;
  unlockScroll: () => void;
  scrollToTopImmediate: () => void;
  scrollToTarget: (target: string | HTMLElement | number) => void;
  refreshScrollTrigger: () => void;
  killAllScrollTriggers: () => void;
}

const MotionContext = createContext<MotionContextValue>({
  lenis: null,
  reducedMotion: false,
  scrollDirection: "up",
  isScrolled: false,
  isScrollLocked: false,
  lockScroll: () => {},
  unlockScroll: () => {},
  scrollToTopImmediate: () => {},
  scrollToTarget: () => {},
  refreshScrollTrigger: () => {},
  killAllScrollTriggers: () => {},
});

let pluginsRegistered = false;

function ensureGsapPlugins() {
  if (typeof window === "undefined" || pluginsRegistered) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  pluginsRegistered = true;
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const [lenisInstance, setLenisInstance] = useState<Lenis | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [scrollDirection, setScrollDirection] = useState<ScrollDirection>("up");
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [isScrollLocked, setIsScrollLocked] = useState<boolean>(false);

  const lenisRef = useRef<Lenis | null>(null);
  const lockCountRef = useRef(0);
  const lastYRef = useRef(0);
  const refreshTimerRef = useRef<number | null>(null);

  // Track prefers-reduced-motion dynamically on client only.
  useEffect(() => {
    ensureGsapPlugins();

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncReduced = () => {
      const reduced = mq.matches;
      setReducedMotion(reduced);
      document.documentElement.classList.toggle("motion", !reduced);
      document.documentElement.classList.add("js");
    };

    syncReduced();
    mq.addEventListener("change", syncReduced);
    return () => mq.removeEventListener("change", syncReduced);
  }, []);

  // Initialize Lenis synced with GSAP ticker + ScrollTrigger (disabled on reduced motion).
  useEffect(() => {
    ensureGsapPlugins();

    if (prefersReducedMotion() || reducedMotion) {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      setLenisInstance(null);

      const handleNativeScroll = () => {
        const y = window.scrollY;
        const delta = y - lastYRef.current;
        if (Math.abs(delta) > 6) {
          setScrollDirection(delta > 0 && y > 30 ? "down" : "up");
          lastYRef.current = y;
        }
        setIsScrolled(y > 30);
      };

      handleNativeScroll();
      window.addEventListener("scroll", handleNativeScroll, { passive: true });
      return () => {
        window.removeEventListener("scroll", handleNativeScroll);
      };
    }

    const lenis = new Lenis({
      lerp: MOTION_SCROLL.lenisLerp,
      wheelMultiplier: MOTION_SCROLL.wheelMultiplier,
      touchMultiplier: MOTION_SCROLL.touchMultiplier,
      // Let modal dialogs/menus keep native wheel & touchpad scroll even while Lenis is stopped.
      prevent: (node) => {
        const role = node.getAttribute?.("role");
        return (
          role === "dialog" ||
          role === "menu" ||
          node.getAttribute?.("aria-modal") === "true"
        );
      },
    });

    lenisRef.current = lenis;
    setLenisInstance(lenis);

    const onLenisScroll = (instance: Lenis) => {
      ScrollTrigger.update();
      const y = instance.scroll;
      const delta = y - lastYRef.current;
      if (Math.abs(delta) > 6) {
        setScrollDirection(delta > 0 && y > 30 ? "down" : "up");
        lastYRef.current = y;
      }
      setIsScrolled(y > 30);
    };

    lenis.on("scroll", onLenisScroll);

    const rafTick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(rafTick);
    gsap.ticker.lagSmoothing(0);

    if (lockCountRef.current > 0) {
      lenis.stop();
    }

    return () => {
      lenis.off("scroll", onLenisScroll);
      gsap.ticker.remove(rafTick);
      lenis.destroy();
      lenisRef.current = null;
      setLenisInstance(null);
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, [reducedMotion]);

  const lockScroll = useCallback(() => {
    lockCountRef.current += 1;
    setIsScrollLocked(true);
    if (lenisRef.current) {
      lenisRef.current.stop();
    } else if (typeof document !== "undefined") {
      document.documentElement.style.overflow = "hidden";
    }
  }, []);

  const unlockScroll = useCallback(() => {
    lockCountRef.current = Math.max(0, lockCountRef.current - 1);
    if (lockCountRef.current === 0) {
      setIsScrollLocked(false);
      if (lenisRef.current) {
        lenisRef.current.start();
      }
      if (typeof document !== "undefined") {
        document.documentElement.style.overflow = "";
      }
    }
  }, []);

  const scrollToTopImmediate = useCallback(() => {
    lastYRef.current = 0;
    setScrollDirection("up");
    setIsScrolled(false);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true, force: true });
    }
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, []);

  const scrollToTarget = useCallback((target: string | HTMLElement | number) => {
    if (typeof window === "undefined") return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, {
        duration: 1.25,
        offset: -72,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
      return;
    }

    if (typeof target === "number") {
      window.scrollTo({ top: target });
      return;
    }

    const element =
      typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    element?.scrollIntoView();
  }, []);

  const refreshScrollTrigger = useCallback(() => {
    if (typeof window === "undefined") return;
    ensureGsapPlugins();
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      ScrollTrigger.refresh();
      refreshTimerRef.current = null;
    }, 120);
  }, []);

  const killAllScrollTriggers = useCallback(() => {
    if (typeof window === "undefined") return;
    ensureGsapPlugins();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  }, []);

  const value = useMemo<MotionContextValue>(
    () => ({
      lenis: lenisInstance,
      reducedMotion,
      scrollDirection,
      isScrolled,
      isScrollLocked,
      lockScroll,
      unlockScroll,
      scrollToTopImmediate,
      scrollToTarget,
      refreshScrollTrigger,
      killAllScrollTriggers,
    }),
    [
      lenisInstance,
      reducedMotion,
      scrollDirection,
      isScrolled,
      isScrollLocked,
      lockScroll,
      unlockScroll,
      scrollToTopImmediate,
      scrollToTarget,
      refreshScrollTrigger,
      killAllScrollTriggers,
    ]
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion() {
  return useContext(MotionContext);
}
