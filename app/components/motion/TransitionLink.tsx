import { type MouseEvent } from "react";
import { Link, useLocation, useResolvedPath, type LinkProps } from "react-router";
import { useMotion } from "./MotionProvider";
import { usePageTransition } from "./TransitionProvider";

export interface TransitionLinkProps extends LinkProps {
  transitionLabel?: string;
  transitionBackdrop?: string | null;
}

export function TransitionLink({
  to,
  target,
  onClick,
  transitionLabel,
  transitionBackdrop,
  children,
  ...rest
}: TransitionLinkProps) {
  const resolved = useResolvedPath(to);
  const location = useLocation();
  const { scrollToTarget } = useMotion();
  const { transitionTo, getState } = usePageTransition();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;

    // Preserve default browser behavior for modifier clicks, non-primary buttons, or new-tab targets.
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0 ||
      (target && target !== "_self") ||
      e.currentTarget.hasAttribute("download")
    ) {
      return;
    }

    if (typeof to === "string") {
      if (
        to.startsWith("http://") ||
        to.startsWith("https://") ||
        to.startsWith("mailto:") ||
        to.startsWith("tel:")
      ) {
        return;
      }
      if (to.startsWith("#")) {
        e.preventDefault();
        scrollToTarget(to);
        return;
      }
    }

    const targetFull = `${resolved.pathname}${resolved.search}${resolved.hash}`;
    const currentFull = `${location.pathname}${location.search}${location.hash}`;

    // Same URL click: ignore without running transition curtain.
    if (targetFull === currentFull) {
      e.preventDefault();
      if (resolved.hash) {
        scrollToTarget(resolved.hash);
      }
      return;
    }

    // Same pathname with hash change (e.g. / -> /#trending): scroll smoothly in-page.
    if (
      resolved.pathname === location.pathname &&
      resolved.search === location.search &&
      resolved.hash
    ) {
      e.preventDefault();
      window.history.replaceState(null, "", targetFull);
      scrollToTarget(resolved.hash);
      return;
    }

    e.preventDefault();

    if (getState() !== "idle") {
      return;
    }

    const fallbackText =
      transitionLabel ||
      e.currentTarget.getAttribute("aria-label") ||
      e.currentTarget.textContent?.trim() ||
      undefined;

    transitionTo(targetFull, fallbackText, transitionBackdrop);
  };

  return (
    <Link to={to} target={target} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}
