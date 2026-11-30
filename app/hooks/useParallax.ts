import { type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { isMobileViewport, MOTION_EASE } from "~/lib/motion";
import { useMotion } from "~/components/motion/MotionProvider";

interface UseParallaxOptions {
  /** Vertical drift percentage (e.g. 12 moves from -12% to +12%) */
  yPercent?: number;
  /** Optional subtle scale shift across scroll */
  scaleFrom?: number;
  scaleTo?: number;
  /** Container trigger element; defaults to target element's parent or target */
  triggerRef?: RefObject<HTMLElement | null>;
  start?: string;
  end?: string;
  enabled?: boolean;
  disableOnMobile?: boolean;
}

export function useParallax(
  targetRef: RefObject<HTMLElement | null>,
  {
    yPercent = 12,
    scaleFrom = 1.06,
    scaleTo = 1.14,
    triggerRef,
    start = "top bottom",
    end = "bottom top",
    enabled = true,
    disableOnMobile = true,
  }: UseParallaxOptions = {}
) {
  const { reducedMotion } = useMotion();

  useGSAP(
    () => {
      if (typeof window === "undefined") return;
      const target = targetRef.current;
      if (!target || !enabled || reducedMotion) return;
      if (disableOnMobile && isMobileViewport()) return;

      gsap.registerPlugin(ScrollTrigger);

      const trigger = triggerRef?.current || target.parentElement || target;

      gsap.fromTo(
        target,
        { yPercent: -yPercent, scale: scaleFrom },
        {
          yPercent,
          scale: scaleTo,
          ease: MOTION_EASE.scrub,
          scrollTrigger: {
            trigger,
            start,
            end,
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );
    },
    {
      dependencies: [
        enabled,
        yPercent,
        scaleFrom,
        scaleTo,
        start,
        end,
        disableOnMobile,
        reducedMotion,
      ],
      revertOnUpdate: true,
    }
  );
}
