import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Route } from "./+types/root";
import "./app.css";
import { TooltipProvider } from "./components/ui/tooltip";
import { ThemeProvider } from "./components/theme-provider";
import { MotionProvider } from "./components/motion/MotionProvider";
import { Cursor } from "./components/motion/Cursor";
import { Preloader } from "./components/motion/Preloader";
import { TransitionProvider } from "./components/motion/TransitionProvider";
import { TransitionLink } from "./components/motion/TransitionLink";
import { RouteProgress } from "./components/loading";

// Pre-paint script sets .dark/.light + .js + .motion + data-preloader="skip" before first paint.
const HEAD_INIT_SCRIPT =
  "(function(){try{var r=document.documentElement;r.classList.add('js');if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){r.classList.add('motion');}var s=localStorage.getItem('ui-theme')||'dark';var t=s==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):s;r.classList.remove('light','dark');r.classList.add(t==='light'?'light':'dark');var force=new URLSearchParams(window.location.search).get('preloader')==='force';if(!force){try{if(window.sessionStorage.getItem('xrinema-preloader-seen')==='1'){r.dataset.preloader='skip';}}catch(e){}}}catch(e){}})();";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://image.tmdb.org" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: HEAD_INIT_SCRIPT }}
        />
        <noscript>
          <style>{"#xrinema-preloader{display:none!important}"}</style>
        </noscript>
        <Meta />
        <Links />
      </head>
      <body>
        <TooltipProvider>
          {children}
          <ScrollRestoration />
          <Scripts />
        </TooltipProvider>
      </body>
    </html>
  );
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnReconnect: false,
        retry: false,
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        networkMode: "always",
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
  if (typeof window === "undefined") {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

export default function App() {
  const queryClient = getQueryClient();
  return (
    <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
      <MotionProvider>
        <QueryClientProvider client={queryClient}>
          <TransitionProvider>
            <RouteProgress />
            <Preloader />
            <Cursor />
            <Outlet />
          </TransitionProvider>
        </QueryClientProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let code = "ERR";
  let title = "Projection Interrupted";
  let details = "An unexpected error occurred while rendering this reel.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    code = String(error.status);
    title = error.status === 404 ? "Reel Not Found" : "Route Error";
    details =
      error.status === 404
        ? "The requested film or cast dossier could not be located in this archive."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
      <MotionProvider>
        <TransitionProvider>
          <main className="min-h-dvh bg-background text-foreground flex items-center py-24">
            <div className="editorial-container space-y-6">
              <p className="font-mono-meta text-[var(--c-accent-text)]">
                Archive Code {code}
              </p>
              <h1 className="font-display text-[clamp(3.5rem,11vw,9rem)] leading-[0.86]">
                {title}
              </h1>
              <p className="max-w-lg text-muted-foreground">{details}</p>
              <div className="pt-2">
                <TransitionLink
                  to="/"
                  transitionLabel="Home"
                  className="inline-flex min-h-11 items-center border border-border bg-[var(--c-accent)] px-6 py-3 font-mono-meta text-xs font-medium text-[var(--c-accent-ink)] hover:opacity-90 transition-opacity"
                >
                  Return to Home
                </TransitionLink>
              </div>
              {stack && (
                <pre className="mt-8 max-w-full overflow-x-auto border border-border bg-card p-4 font-mono text-xs text-muted-foreground">
                  <code>{stack}</code>
                </pre>
              )}
            </div>
          </main>
        </TransitionProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}
