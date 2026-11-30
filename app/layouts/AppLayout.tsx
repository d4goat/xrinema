import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import Navbar from "~/components/navbar";
import { useMotion } from "~/components/motion/MotionProvider";
import { TransitionLink } from "~/components/motion/TransitionLink";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";

export default function AppLayout() {
  const { pathname, hash } = useLocation();
  const { scrollToTarget, refreshScrollTrigger } = useMotion();

  useEffect(() => {
    if (!hash) return;
    const timer = window.setTimeout(() => {
      scrollToTarget(hash);
      refreshScrollTrigger();
    }, 80);

    const onScrollHash = () => {
      scrollToTarget(hash);
      refreshScrollTrigger();
    };
    window.addEventListener("xrinema:scroll-hash", onScrollHash);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("xrinema:scroll-hash", onScrollHash);
    };
  }, [pathname, hash, scrollToTarget, refreshScrollTrigger]);

  return (
    <div className="relative min-h-dvh flex flex-col bg-background text-foreground">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <div className="film-grain" aria-hidden="true" />

      <Navbar />

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>

      <footer className="relative z-40 border-t border-border bg-background text-foreground overflow-x-clip">
        <div
          aria-hidden="true"
          className="border-b border-border overflow-hidden py-3 bg-card/40"
        >
          <div className="xrinema-marquee-track font-mono-meta text-[11px] text-muted-foreground">
            {Array.from({ length: 6 }).map((_, idx) => (
              <span key={idx} className="inline-flex items-center gap-6 px-4 whitespace-nowrap">
                <span>XRINEMA CINEMA ARCHIVE</span>
                <span className="inline-block size-1 rounded-full bg-[var(--c-accent)]" />
                <span>CURATED MOTION &amp; CAST INDEX</span>
                <span className="inline-block size-1 rounded-full bg-current opacity-40" />
                <span>LIVE TMDB CATALOGUE</span>
                <span className="inline-block size-1 rounded-full bg-current opacity-40" />
              </span>
            ))}
          </div>
        </div>

        <div className="editorial-container py-12 md:py-16">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:items-end">
            <div className="md:col-span-6 space-y-4">
              <p className="font-mono-meta text-[11px] text-muted-foreground">
                05 / Cinema Dossier &amp; Archive
              </p>
              <TransitionLink
                to="/"
                transitionLabel="Xrinema Index"
                className="inline-block font-display text-[clamp(4.5rem,14vw,11.5rem)] leading-[0.8] tracking-[-0.04em] hover:text-[var(--c-accent-text)] transition-colors"
                data-cursor="HOME"
              >
                XRINEMA
              </TransitionLink>
              <p className="max-w-md text-sm text-muted-foreground leading-relaxed">
                Editorial film and cast reference catalogue built around The
                Movie Database archive.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h2 className="font-mono-meta text-[11px] text-muted-foreground">
                Directory
              </h2>
              <ul className="flex flex-col gap-1 text-sm">
                <li>
                  <TransitionLink
                    to="/"
                    transitionLabel="Index Overview"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Index Overview</span>
                      <span aria-hidden="true">Index Overview</span>
                    </span>
                  </TransitionLink>
                </li>
                <li>
                  <TransitionLink
                    to="/#trending"
                    transitionLabel="Trending Slate"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Trending Slate</span>
                      <span aria-hidden="true">Trending Slate</span>
                    </span>
                  </TransitionLink>
                </li>
                <li>
                  <TransitionLink
                    to="/#top-rated"
                    transitionLabel="Top Rated Archive"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Top Rated Archive</span>
                      <span aria-hidden="true">Top Rated Archive</span>
                    </span>
                  </TransitionLink>
                </li>
                <li>
                  <TransitionLink
                    to="/#upcoming"
                    transitionLabel="Upcoming Releases"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Upcoming Releases</span>
                      <span aria-hidden="true">Upcoming Releases</span>
                    </span>
                  </TransitionLink>
                </li>
                <li>
                  <TransitionLink
                    to="/search"
                    transitionLabel="Search Archive"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Search Archive</span>
                      <span aria-hidden="true">Search Archive</span>
                    </span>
                  </TransitionLink>
                </li>
                <li>
                  <TransitionLink
                    to="/discover?media=movie"
                    transitionLabel="Discover Movies"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Discover Movies</span>
                      <span aria-hidden="true">Discover Movies</span>
                    </span>
                  </TransitionLink>
                </li>
                <li>
                  <TransitionLink
                    to="/discover?media=tv"
                    transitionLabel="Discover Series"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>Discover Series</span>
                      <span aria-hidden="true">Discover Series</span>
                    </span>
                  </TransitionLink>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h2 className="font-mono-meta text-[11px] text-muted-foreground">
                Source &amp; Credits
              </h2>
              <ul className="flex flex-col gap-1 text-sm">
                <li>
                  <a
                    href="https://www.themoviedb.org/"
                    target="_blank"
                    rel="noreferrer"
                    className="group inline-flex min-h-11 items-center py-1"
                  >
                    <span className="roll">
                      <span>The Movie Database (TMDB)</span>
                      <span aria-hidden="true">The Movie Database (TMDB)</span>
                    </span>
                  </a>
                </li>
                <li>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button
                        type="button"
                        className="group inline-flex min-h-11 items-center py-1 text-left"
                      >
                        <span className="roll">
                          <span>Archive &amp; Data Notice</span>
                          <span aria-hidden="true">Archive &amp; Data Notice</span>
                        </span>
                      </button>
                    </DialogTrigger>
                    <DialogContent className="rounded-sm border border-border bg-card text-card-foreground">
                      <DialogHeader>
                        <DialogTitle className="font-display text-3xl tracking-tight">
                          Archive &amp; Data Notice
                        </DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                          Film metadata, credits, trailers, and imagery are
                          fetched live via the local Express proxy from The
                          Movie Database (TMDB). Theme preferences are stored
                          locally in your browser under the ui-theme key, and
                          first-load preloader state uses sessionStorage.
                        </DialogDescription>
                      </DialogHeader>
                    </DialogContent>
                  </Dialog>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              Data provided by TMDB API
            </p>
            <p className="font-mono-meta text-[11px] text-muted-foreground">
              XRINEMA Editorial Edition
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
