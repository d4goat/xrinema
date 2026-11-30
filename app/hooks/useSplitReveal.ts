import { type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_SCROLL,
  MOTION_STAGGER,
} from "~/lib/motion";
import { useMotion } from "~/components/motion/MotionProvider";

type SplitMode = "lines" | "words" | "chars";
type RevealTrigger = "scroll" | "intro";

interface UseSplitRevealOptions {
  type?: SplitMode;
  trigger?: RevealTrigger;
  delay?: number;
  enabled?: boolean;
  start?: string;
  resetKey?: string | number;
}

export function useSplitReveal(
  ref: RefObject<HTMLElement | null>,
  {
    type = "lines",
    trigger = "scroll",
    delay = 0,
    enabled = true,
    start = MOTION_SCROLL.triggerStart,
    resetKey,
  }: UseSplitRevealOptions = {}
) {
  const { reducedMotion } = useMotion();

  useGSAP(
    () => {
      if (typeof window === "undefined") return;
      const el = ref.current;
      if (!el || !enabled) return;

      gsap.registerPlugin(ScrollTrigger, SplitText);

      if (reducedMotion) {
        gsap.set(el, { visibility: "visible", clearProps: "transform,opacity" });
        return;
      }

      let hasCompleted = false;
      const duration =
        type === "chars" ? MOTION_DURATION.entrance : MOTION_DURATION.entranceSlow;
      const stagger = MOTION_STAGGER[type];

      const split = SplitText.create(el, {
        type: type === "lines" ? "lines" : `lines,${type}`,
        mask: "lines",
        autoSplit: true,
        aria: "auto",
        linesClass: "split-line",
        onSplit(self) {
          gsap.set(el, { visibility: "visible" });
          if (hasCompleted) return;

          const targets =
            type === "lines"
              ? self.lines
              : type === "words"
                ? self.words
                : self.chars;

          if (!targets.length) return;

          return gsap.from(targets, {
            yPercent: 110,
            rotate: type === "chars" ? 0 : 1.5,
            duration,
            stagger,
            ease: MOTION_EASE.out,
            delay,
            clearProps: "transform,willChange",
            onComplete: () => {
              hasCompleted = true;
            },
            scrollTrigger:
              trigger === "scroll"
                ? {
                    trigger: el,
                    start,
                    once: true,
                  }
                : undefined,
          });
        },
      });

      const safetyTimer = window.setTimeout(() => {
        if (el) {
          gsap.set(el, { visibility: "visible" });
        }
      }, 350);

      return () => {
        window.clearTimeout(safetyTimer);
        split.revert();
      };
    },
    {
      dependencies: [enabled, type, trigger, delay, start, reducedMotion, resetKey],
      revertOnUpdate: true,
    }
  );
}
