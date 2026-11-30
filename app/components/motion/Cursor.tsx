import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { gsap } from "gsap";
import { isFinePointer, MOTION_EASE } from "~/lib/motion";
import { useMotion } from "./MotionProvider";

const NATIVE_HIDE_SELECTOR = "input, textarea, select, iframe, [contenteditable='true']";

export function Cursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  const [enabled, setEnabled] = useState(false);
  const pointerPos = useRef({ x: -100, y: -100 });
  const visibleRef = useRef(false);
  const { reducedMotion } = useMotion();
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setEnabled(mq.matches && !reducedMotion);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [reducedMotion]);

  // Clear active cursor label on navigation so old route state never lingers.
  useEffect(() => {
    const ring = ringRef.current;
    const label = labelRef.current;
    if (ring) ring.classList.remove("is-active");
    if (label) label.textContent = "";
  }, [pathname]);

  useEffect(() => {
    if (!enabled) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!dot || !ring || !label || !isFinePointer()) return;

    const dotX = gsap.quickTo(dot, "x", { duration: 0.12, ease: MOTION_EASE.soft });
    const dotY = gsap.quickTo(dot, "y", { duration: 0.12, ease: MOTION_EASE.soft });
    const ringX = gsap.quickTo(ring, "x", { duration: 0.42, ease: MOTION_EASE.out });
    const ringY = gsap.quickTo(ring, "y", { duration: 0.42, ease: MOTION_EASE.out });

    const evaluateTarget = (targetEl: Element | null) => {
      if (!targetEl) {
        ring.classList.remove("is-active");
        if (label.textContent) label.textContent = "";
        return;
      }

      if (targetEl.closest(NATIVE_HIDE_SELECTOR)) {
        dot.classList.remove("is-visible");
        ring.classList.remove("is-visible", "is-active");
        return;
      }

      if (visibleRef.current) {
        dot.classList.add("is-visible");
        ring.classList.add("is-visible");
      }

      const cursorHost = targetEl.closest<HTMLElement>("[data-cursor]");
      const nextText = cursorHost?.dataset.cursor?.trim() || "";

      ring.classList.toggle("is-active", nextText.length > 0);
      if (label.textContent !== nextText) {
        label.textContent = nextText;
      }
    };

    const handleMove = (e: PointerEvent) => {
      pointerPos.current.x = e.clientX;
      pointerPos.current.y = e.clientY;
      visibleRef.current = true;

      dotX(e.clientX);
      dotY(e.clientY);
      ringX(e.clientX);
      ringY(e.clientY);

      evaluateTarget(e.target as Element | null);
    };

    const handleScroll = () => {
      if (!visibleRef.current) return;
      const el = document.elementFromPoint(pointerPos.current.x, pointerPos.current.y);
      evaluateTarget(el);
    };

    const handleLeave = () => {
      visibleRef.current = false;
      dot.classList.remove("is-visible");
      ring.classList.remove("is-visible", "is-active");
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.documentElement.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("scroll", handleScroll);
      document.documentElement.removeEventListener("mouseleave", handleLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div ref={dotRef} className="cinema-cursor-dot" aria-hidden="true" />
      <div ref={ringRef} className="cinema-cursor-ring" aria-hidden="true">
        <span ref={labelRef} className="cinema-cursor-label" />
      </div>
    </>
  );
}
