import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { isFinePointer, MOTION_DURATION, MOTION_EASE } from "~/lib/motion";
import { useMotion } from "./MotionProvider";

interface MagneticButtonProps {
  children: ReactNode;
  strength?: number;
  className?: string;
}

export function MagneticButton({
  children,
  strength = 0.28,
  className = "inline-block",
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion || !isFinePointer()) return;

    const xTo = gsap.quickTo(el, "x", {
      duration: MOTION_DURATION.hover,
      ease: MOTION_EASE.soft,
    });
    const yTo = gsap.quickTo(el, "y", {
      duration: MOTION_DURATION.hover,
      ease: MOTION_EASE.soft,
    });

    const handleMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      xTo(dx * strength);
      yTo(dy * strength);
    };

    const handleLeave = () => {
      xTo(0);
      yTo(0);
    };

    el.addEventListener("pointermove", handleMove);
    el.addEventListener("pointerleave", handleLeave);

    return () => {
      el.removeEventListener("pointermove", handleMove);
      el.removeEventListener("pointerleave", handleLeave);
      gsap.set(el, { clearProps: "x,y" });
    };
  }, [strength, reducedMotion]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
