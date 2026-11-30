import { useRef, type ElementType, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MOTION_DURATION, MOTION_EASE, MOTION_SCROLL } from "~/lib/motion";
import { useMotion } from "./MotionProvider";

type RevealVariant = "up" | "fade" | "clip" | "scale";

interface RevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  delay?: number;
  duration?: number;
  trigger?: "scroll" | "mount";
  enabled?: boolean;
  className?: string;
  as?: ElementType;
}

export function Reveal({
  children,
  variant = "up",
  delay = 0,
  duration,
  trigger = "scroll",
  enabled = true,
  className,
  as: Component = "div",
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useMotion();

  useGSAP(
    () => {
      if (typeof window === "undefined") return;
      const el = ref.current;
      if (!el || !enabled) return;

      gsap.registerPlugin(ScrollTrigger);

      if (reducedMotion) {
        gsap.set(el, {
          visibility: "visible",
          autoAlpha: 1,
          clearProps: "transform,clipPath",
        });
        return;
      }

      const targetDuration =
        duration ??
        (variant === "fade" ? MOTION_DURATION.entrance : MOTION_DURATION.entranceSlow);

      const fromVars: gsap.TweenVars =
        variant === "fade"
          ? { autoAlpha: 0 }
          : variant === "clip"
            ? { clipPath: "inset(100% 0% 0% 0%)", autoAlpha: 1 }
            : variant === "scale"
              ? { scale: 1.14, clipPath: "inset(10% 10% 10% 10%)", autoAlpha: 1 }
              : { y: 36, autoAlpha: 0 };

      const toVars: gsap.TweenVars =
        variant === "clip" || variant === "scale"
          ? { clipPath: "inset(0% 0% 0% 0%)", scale: 1, autoAlpha: 1 }
          : { y: 0, autoAlpha: 1 };

      gsap.set(el, { visibility: "visible" });

      gsap.fromTo(el, fromVars, {
        ...toVars,
        duration: targetDuration,
        delay,
        ease: MOTION_EASE.out,
        clearProps: "transform,clipPath,willChange",
        scrollTrigger:
          trigger === "scroll"
            ? {
                trigger: el,
                start: MOTION_SCROLL.triggerStart,
                once: true,
              }
            : undefined,
      });
    },
    {
      dependencies: [variant, delay, duration, trigger, enabled, reducedMotion],
      revertOnUpdate: true,
    }
  );

  return (
    <Component ref={ref} data-reveal={variant} className={className}>
      {children}
    </Component>
  );
}
