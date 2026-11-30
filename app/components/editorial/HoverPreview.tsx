import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { TmdbImage } from "~/components/loading";
import { useMotion } from "~/components/motion/MotionProvider";
import { isFinePointer, MOTION_DURATION, MOTION_EASE } from "~/lib/motion";

interface HoverPreviewProps {
  path: string | null | undefined;
  title: string;
  pointerPos: { x: number; y: number } | null;
  active: boolean;
  fallbackKind?: "movie" | "person";
}

const PREVIEW_W = 200;
const PREVIEW_H = 300;
const OFFSET = 22;

function clampPreviewCoords(pos: { x: number; y: number }): { x: number; y: number } {
  const maxX = Math.max(24, window.innerWidth - PREVIEW_W - 24);
  const maxY = Math.max(24, window.innerHeight - PREVIEW_H - 24);
  const tx = Math.min(pos.x + OFFSET, maxX);
  const ty = Math.min(Math.max(24, pos.y - PREVIEW_H * 0.35), maxY);
  return { x: tx, y: ty };
}

export function HoverPreview({
  path,
  title,
  pointerPos,
  active,
  fallbackKind = "movie",
}: HoverPreviewProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const quickXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickYRef = useRef<gsap.QuickToFunc | null>(null);
  const wasActiveRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const { reducedMotion } = useMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const el = elRef.current;
    if (!el || reducedMotion || !isFinePointer()) return;

    quickXRef.current = gsap.quickTo(el, "x", {
      duration: MOTION_DURATION.hover,
      ease: MOTION_EASE.out,
    });
    quickYRef.current = gsap.quickTo(el, "y", {
      duration: MOTION_DURATION.hover,
      ease: MOTION_EASE.out,
    });

    return () => {
      quickXRef.current = null;
      quickYRef.current = null;
    };
  }, [reducedMotion, mounted]);

  useEffect(() => {
    const el = elRef.current;
    if (!active || !pointerPos) {
      wasActiveRef.current = false;
      return;
    }

    const { x: tx, y: ty } = clampPreviewCoords(pointerPos);

    if (!wasActiveRef.current && el) {
      wasActiveRef.current = true;
      gsap.set(el, { x: tx, y: ty });
      // Keep quickTo internal target aligned immediately after snapping.
      quickXRef.current?.(tx);
      quickYRef.current?.(ty);
      return;
    }

    if (quickXRef.current && quickYRef.current) {
      quickXRef.current(tx);
      quickYRef.current(ty);
    } else if (el) {
      gsap.set(el, { x: tx, y: ty });
    }
  }, [active, pointerPos]);

  if (reducedMotion || !mounted) return null;

  return createPortal(
    <div
      ref={elRef}
      aria-hidden="true"
      data-testid="hover-preview"
      className={`pointer-events-none fixed left-0 top-0 z-[995] hidden md:block w-[200px] transition-opacity duration-200 ${
        active && pointerPos ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="overflow-hidden rounded-xs border border-border bg-card shadow-2xl">
        <TmdbImage
          path={path}
          size="card"
          eager
          fallbackKind={fallbackKind}
          alt={title}
          aspectRatio="2 / 3"
          className="w-full rounded-none border-0"
        />
      </div>
    </div>,
    document.body
  );
}
