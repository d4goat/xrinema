import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { Compass, Search, X } from "lucide-react";
import { SearchDialog } from "./editorial/SearchDialog";
import { ModeToggle } from "./mode-toggle";
import { useTheme } from "./theme-provider";
import { useMotion } from "./motion/MotionProvider";
import { TransitionLink } from "./motion/TransitionLink";
import { MOTION_DURATION, MOTION_EASE, MOTION_STAGGER } from "~/lib/motion";

interface NavItem {
  index: string;
  label: string;
  subtitle: string;
  to: string;
  hash?: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    index: "01",
    label: "Index",
    subtitle: "Editorial feature overview & screening slate",
    to: "/",
  },
  {
    index: "02",
    label: "Trending",
    subtitle: "Popular theatrical & current cinema releases",
    to: "/#trending",
    hash: "#trending",
  },
  {
    index: "03",
    label: "Top Rated",
    subtitle: "Critically acclaimed archive selections",
    to: "/#top-rated",
    hash: "#top-rated",
  },
  {
    index: "04",
    label: "Upcoming",
    subtitle: "Forthcoming features entering projection",
    to: "/#upcoming",
    hash: "#upcoming",
  },
  {
    index: "05",
    label: "Discover",
    subtitle: "Filter films by genre, release year, and rating",
    to: "/discover",
  },
  {
    index: "06",
    label: "Series",
    subtitle: "Broadcast television, seasons & episode archives",
    to: "/discover?media=tv",
  },
];

const Navbar = () => {
  const { pathname, search, hash } = useLocation();
  const { theme, setTheme } = useTheme();
  const {
    isScrolled,
    reducedMotion,
    lockScroll,
    unlockScroll,
    scrollToTarget,
  } = useMotion();

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuRendered, setMenuRendered] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeHomeKey, setActiveHomeKey] = useState<string>("01");

  const headerRef = useRef<HTMLElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const pillMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const prevOpenRef = useRef(false);
  const isScrolledRef = useRef(isScrolled);
  isScrolledRef.current = isScrolled;

  // Morph between full top bar (scrollY <= 30) and top-right floating pill (scrollY > 30)
  useGSAP(
    () => {
      const header = headerRef.current;
      const pill = pillRef.current;
      if (!header || !pill) return;

      const showTopBar = !isScrolled && !menuOpen;
      const showPill = isScrolled && !menuOpen;

      if (reducedMotion) {
        gsap.set(header, {
          yPercent: showTopBar ? 0 : -110,
          autoAlpha: showTopBar ? 1 : 0,
        });
        gsap.set(pill, {
          y: showPill ? 0 : -12,
          scale: showPill ? 1 : 0.9,
          autoAlpha: showPill ? 1 : 0,
        });
        return;
      }

      gsap.to(header, {
        yPercent: showTopBar ? 0 : -110,
        autoAlpha: showTopBar ? 1 : 0,
        duration: MOTION_DURATION.ui,
        ease: MOTION_EASE.out,
        overwrite: true,
      });

      gsap.to(pill, {
        y: showPill ? 0 : -12,
        scale: showPill ? 1 : 0.9,
        autoAlpha: showPill ? 1 : 0,
        duration: MOTION_DURATION.ui,
        ease: MOTION_EASE.out,
        overwrite: true,
      });
    },
    { dependencies: [isScrolled, menuOpen, reducedMotion] }
  );

  const openMenu = useCallback(() => {
    setMenuRendered(true);
    setMenuOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  // Lock background scroll while fullscreen menu is open
  useEffect(() => {
    if (menuOpen) {
      lockScroll();
      return () => unlockScroll();
    }
  }, [menuOpen, lockScroll, unlockScroll]);

  // Global Cmd/Ctrl+K (and / outside inputs) opens the archive search modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (menuOpen) setMenuOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }

      if (!isEditable && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (menuOpen) setMenuOpen(false);
        setSearchOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  // Animate fullscreen menu overlay open/close and manage focus restoration
  useEffect(() => {
    const overlay = overlayRef.current;
    const panel = panelRef.current;

    if (menuOpen && menuRendered && overlay && panel) {
      const items = panel.querySelectorAll<HTMLElement>("[data-menu-item]");
      const metaEls = panel.querySelectorAll<HTMLElement>("[data-menu-meta]");

      if (reducedMotion) {
        gsap.set(overlay, { autoAlpha: 1 });
        gsap.set(panel, { clipPath: "inset(0% 0% 0% 0%)" });
        gsap.set([items, metaEls], { autoAlpha: 1, yPercent: 0 });
      } else {
        gsap.killTweensOf([overlay, panel, items, metaEls]);
        gsap
          .timeline()
          .set(overlay, { autoAlpha: 1 })
          .fromTo(
            panel,
            { clipPath: "inset(0% 0% 100% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: MOTION_DURATION.curtainEnter,
              ease: MOTION_EASE.inOut,
            }
          )
          .fromTo(
            items,
            { yPercent: 100, autoAlpha: 0 },
            {
              yPercent: 0,
              autoAlpha: 1,
              duration: MOTION_DURATION.entrance,
              stagger: MOTION_STAGGER.items,
              ease: MOTION_EASE.out,
              clearProps: "transform",
            },
            "-=0.45"
          )
          .fromTo(
            metaEls,
            { autoAlpha: 0, y: 12 },
            {
              autoAlpha: 1,
              y: 0,
              duration: MOTION_DURATION.ui,
              stagger: 0.04,
              ease: MOTION_EASE.out,
              clearProps: "transform",
            },
            "-=0.5"
          );
      }

      const focusTimer = window.setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 60);

      return () => window.clearTimeout(focusTimer);
    }

    if (!menuOpen && menuRendered && overlay && panel) {
      const finishClose = () => {
        setMenuRendered(false);
        if (prevOpenRef.current) {
          const targetBtn = isScrolledRef.current
            ? pillMenuButtonRef.current
            : menuButtonRef.current;
          targetBtn?.focus();
        }
      };

      if (reducedMotion) {
        gsap.to(overlay, {
          autoAlpha: 0,
          duration: MOTION_DURATION.reducedFade,
          onComplete: finishClose,
        });
      } else {
        gsap.killTweensOf([overlay, panel]);
        gsap
          .timeline({ onComplete: finishClose })
          .to(panel, {
            clipPath: "inset(0% 0% 100% 0%)",
            duration: MOTION_DURATION.curtainLeave,
            ease: MOTION_EASE.inOut,
          })
          .set(overlay, { autoAlpha: 0 });
      }
    }
  }, [menuOpen, menuRendered, reducedMotion]);

  useEffect(() => {
    prevOpenRef.current = menuOpen;
  }, [menuOpen]);

  // Escape-to-close + focus trap inside fullscreen menu dialog
  useEffect(() => {
    if (!menuRendered) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu();
        return;
      }

      if (e.key !== "Tab" || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute("disabled"));

      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuRendered, closeMenu]);

  // Sync active Home nav indicator with hash and vertical scroll position cleanly
  useEffect(() => {
    if (pathname !== "/") return;

    if (hash === "#trending") setActiveHomeKey("02");
    else if (hash === "#top-rated") setActiveHomeKey("03");
    else if (hash === "#upcoming") setActiveHomeKey("04");
    else setActiveHomeKey("01");

    const sectionIds: { id: string; key: string }[] = [
      { id: "hero", key: "01" },
      { id: "trending", key: "02" },
      { id: "top-rated", key: "03" },
      { id: "upcoming", key: "04" },
    ];

    const onScrollSpy = () => {
      const probeY = window.innerHeight * 0.35;
      let currentKey = "01";
      for (const s of sectionIds) {
        const el = document.getElementById(s.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) {
          currentKey = s.key;
        }
      }
      setActiveHomeKey(currentKey);
    };

    window.addEventListener("scroll", onScrollSpy, { passive: true });
    return () => window.removeEventListener("scroll", onScrollSpy);
  }, [pathname, hash]);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: NavItem,
    fromMenu = false
  ) => {
    if (fromMenu) {
      closeMenu();
    }

    if (item.hash && pathname === "/") {
      e.preventDefault();
      setActiveHomeKey(item.index);
      window.history.replaceState(null, "", item.to);
      window.setTimeout(() => scrollToTarget(item.hash!), fromMenu ? 220 : 0);
      return;
    }

    if (item.to === "/" && pathname === "/") {
      e.preventDefault();
      setActiveHomeKey("01");
      window.history.replaceState(null, "", "/");
      window.setTimeout(() => scrollToTarget(0), fromMenu ? 220 : 0);
      return;
    }
  };

  const isActive = (item: NavItem) => {
    if (item.to === "/discover?media=tv") {
      return (
        pathname === "/discover" &&
        new URLSearchParams(search).get("media") === "tv"
      );
    }
    if (item.to === "/discover") {
      return (
        pathname === "/discover" &&
        new URLSearchParams(search).get("media") !== "tv"
      );
    }
    if (pathname !== "/") return false;
    return activeHomeKey === item.index;
  };

  const isHeroOverlay = pathname === "/" && !isScrolled;

  return (
    <>
      <header
        ref={headerRef}
        data-testid="top-navbar-bar"
        inert={isScrolled || menuOpen ? true : undefined}
        aria-hidden={isScrolled || menuOpen ? true : undefined}
        className={`fixed inset-x-0 top-0 z-[999] transition-colors duration-300 ${
          isScrolled || menuOpen ? "pointer-events-none" : "pointer-events-auto"
        } ${
          isHeroOverlay
            ? "bg-gradient-to-b from-black/75 via-black/35 to-transparent text-[#EDEBE6]"
            : "bg-background/85 backdrop-blur-md border-b border-border/60 text-foreground"
        }`}
      >
        <nav
          aria-label="Primary"
          className="editorial-container flex h-18 items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <TransitionLink
              to="/"
              transitionLabel="Xrinema Index"
              onClick={(e) => handleNavClick(e, NAV_ITEMS[0])}
              className="group inline-flex min-h-11 items-center gap-2.5 pr-2"
              data-cursor="HOME"
            >
              <span
                className="inline-block size-2 rounded-full bg-[var(--c-accent)] transition-transform duration-300 group-hover:scale-125"
                aria-hidden="true"
              />
              <span className="font-display text-3xl tracking-tight leading-none">
                XRINEMA
              </span>
            </TransitionLink>
          </div>

          <ul className="hidden lg:flex items-center gap-5 xl:gap-7 whitespace-nowrap">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item);
              return (
                <li key={item.index}>
                  <TransitionLink
                    to={item.to}
                    transitionLabel={item.label}
                    onClick={(e) => handleNavClick(e, item)}
                    aria-current={active ? "page" : undefined}
                    className={`group relative inline-flex min-h-11 items-center gap-2 px-1 text-sm font-medium tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-accent)] focus-visible:outline-offset-4 ${
                      active ? "opacity-100" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block size-1.5 rounded-full transition-all duration-300 ${
                        active
                          ? "bg-[var(--c-accent)] scale-100"
                          : "bg-current scale-0 group-hover:scale-75 group-hover:opacity-60"
                      }`}
                    />
                    <span className="font-mono-meta text-[10px] opacity-65">
                      {item.index}
                    </span>
                    <span className="roll relative py-0.5">
                      <span>{item.label}</span>
                      <span aria-hidden="true">{item.label}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-1 bottom-2 h-[1.5px] bg-[var(--c-accent)] transition-transform duration-300 origin-left ${
                        active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                      }`}
                    />
                  </TransitionLink>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open archive search (Ctrl+K)"
              data-testid="top-search-button"
              data-cursor="SEARCH"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-sm border border-current/25 px-3 font-mono-meta text-[11px] hover:border-[var(--c-accent)] hover:text-[var(--c-accent)] transition-colors"
            >
              <Search className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <ModeToggle />

            <button
              ref={menuButtonRef}
              type="button"
              onClick={openMenu}
              aria-expanded={menuOpen}
              aria-controls="cinema-menu-overlay"
              aria-label="Open navigation menu"
              data-cursor="MENU"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-sm border border-current/25 px-4 font-mono-meta text-[11px] hover:border-[var(--c-accent)] hover:text-[var(--c-accent)] transition-colors"
            >
              <span className="flex flex-col gap-1" aria-hidden="true">
                <span className="block h-[1.5px] w-4 bg-current" />
                <span className="block h-[1.5px] w-3 bg-current" />
              </span>
              <span>Menu</span>
            </button>
          </div>
        </nav>
      </header>

      {/* Scrolled Top-Right Floating Pill Navbar (scrollY > 30, z-index: 999, zero layout impact) */}
      <div
        ref={pillRef}
        data-testid="floating-navbar-pill"
        inert={!isScrolled || menuOpen ? true : undefined}
        aria-hidden={!isScrolled || menuOpen ? true : undefined}
        style={{ zIndex: 999 }}
        className={`fixed top-4 right-[var(--gutter)] ${
          isScrolled && !menuOpen ? "pointer-events-auto" : "pointer-events-none opacity-0"
        }`}
      >
        <nav
          aria-label="Floating quick navigation"
          className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-background/90 p-1.5 text-foreground shadow-xl backdrop-blur-md"
        >
          <TransitionLink
            to="/"
            transitionLabel="Xrinema Index"
            onClick={(e) => handleNavClick(e, NAV_ITEMS[0])}
            aria-label="Xrinema Home"
            data-cursor="HOME"
            className="inline-flex size-8 items-center justify-center rounded-full hover:bg-secondary/80 transition-colors"
          >
            <span
              aria-hidden="true"
              className="inline-block size-2.5 rounded-full bg-[var(--c-accent)]"
            />
          </TransitionLink>

          <TransitionLink
            to="/discover"
            transitionLabel="Discover"
            aria-label="Discover movies and series"
            title="Discover movies and series"
            data-cursor="EXPLORE"
            data-testid="pill-discover-link"
            className="inline-flex size-8 items-center justify-center rounded-full hover:bg-secondary/80 transition-colors"
          >
            <Compass className="size-3.5" aria-hidden="true" />
          </TransitionLink>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open archive search"
            title="Search archive (Ctrl+K)"
            data-cursor="SEARCH"
            data-testid="pill-search-button"
            className="inline-flex size-8 items-center justify-center rounded-full hover:bg-secondary/80 transition-colors"
          >
            <Search className="size-3.5" aria-hidden="true" />
          </button>

          <ModeToggle compact />

          <button
            ref={pillMenuButtonRef}
            type="button"
            onClick={openMenu}
            aria-expanded={menuOpen}
            aria-controls="cinema-menu-overlay"
            aria-label="Open navigation menu"
            data-cursor="MENU"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3 font-mono-meta text-[10px] text-background transition-opacity hover:opacity-90"
          >
            <span className="flex flex-col gap-1" aria-hidden="true">
              <span className="block h-[1.5px] w-3.5 bg-current" />
              <span className="block h-[1.5px] w-2.5 bg-current" />
            </span>
            <span>Menu</span>
          </button>
        </nav>
      </div>

      {menuRendered && (
        <div
          ref={overlayRef}
          id="cinema-menu-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation directory"
          className="fixed inset-0 z-[var(--z-menu)]"
          style={{ visibility: "hidden" }}
        >
          <div
            ref={panelRef}
            data-lenis-prevent
            className="flex h-full w-full flex-col justify-between bg-background text-foreground overflow-y-auto overscroll-contain"
          >
            <div className="editorial-container flex h-18 shrink-0 items-center justify-between border-b border-border">
              <div className="flex items-center gap-3" data-menu-meta>
                <span
                  className="inline-block size-2 rounded-full bg-[var(--c-accent)]"
                  aria-hidden="true"
                />
                <span className="font-display text-3xl leading-none">
                  XRINEMA
                </span>
                <span className="font-mono-meta hidden sm:inline text-muted-foreground">
                  Projection Directory
                </span>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeMenu}
                aria-label="Close navigation menu"
                data-cursor="CLOSE"
                className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-sm border border-border px-4 font-mono-meta text-[11px] hover:bg-secondary transition-colors"
              >
                <X className="size-4" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <div className="editorial-container py-6 md:py-8">
              <nav aria-label="Fullscreen menu">
                <ul className="divide-y divide-border border-y border-border">
                  {NAV_ITEMS.map((item) => {
                    const active = isActive(item);
                    return (
                      <li key={item.index} className="overflow-hidden">
                        <TransitionLink
                          to={item.to}
                          transitionLabel={item.label}
                          onClick={(e) => handleNavClick(e, item, true)}
                          data-menu-item
                          data-cursor="OPEN"
                          aria-current={active ? "page" : undefined}
                          className="group flex flex-col gap-2 py-4 md:py-5 md:flex-row md:items-baseline md:justify-between transition-colors hover:text-[var(--c-accent-text)]"
                        >
                          <div className="flex items-baseline gap-4 md:gap-8">
                            <span className="font-mono-meta text-xs text-muted-foreground group-hover:text-[var(--c-accent-text)]">
                              {item.index}
                            </span>
                            <span className="font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.88] tracking-tight">
                              {item.label}
                            </span>
                          </div>
                          <span className="font-mono-meta text-[11px] text-muted-foreground md:text-right">
                            {item.subtitle}
                          </span>
                        </TransitionLink>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            <div
              className="editorial-container flex flex-col gap-4 border-t border-border py-6 sm:flex-row sm:items-center sm:justify-between"
              data-menu-meta
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-meta text-[11px] text-muted-foreground mr-2">
                  Palette Mode
                </span>
                {(["dark", "light", "system"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTheme(option)}
                    aria-pressed={theme === option}
                    className={`min-h-11 px-3.5 rounded-sm border font-mono-meta text-[11px] transition-colors ${
                      theme === option
                        ? "border-[var(--c-accent)] bg-[var(--c-accent)] text-[var(--c-accent-ink)]"
                        : "border-border bg-transparent text-foreground hover:bg-secondary"
                    }`}
                  >
                    {option === "dark"
                      ? "Dark Cinema"
                      : option === "light"
                        ? "Light Paper"
                        : "System"}
                  </button>
                ))}
              </div>

              <p className="font-mono-meta text-[11px] text-muted-foreground">
                Press ESC to close directory
              </p>
            </div>
          </div>
        </div>
      )}

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
};

export default Navbar;
