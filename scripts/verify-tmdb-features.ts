import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  buildMediaHref,
  formatCompactCurrency,
  formatEditorialDate,
  formatLanguageName,
  formatRuntime,
} from "../app/lib/format";

const FRONTEND_URL = process.env.BASE_URL || "http://localhost:4173";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3002";
const OUT_DIR = path.resolve(process.cwd(), "feature-proof");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function runUnitAssertions() {
  assert(formatCompactCurrency(0) === "—", "zero budget should format to —");
  assert(
    formatCompactCurrency(140_000_000) === "$140M",
    "140M budget should format compactly"
  );
  assert(formatLanguageName("ja") === "Japanese", "ja should resolve to Japanese");
  assert(formatRuntime(176) === "2h 56m", "176m should format as 2h 56m");
  assert(
    formatEditorialDate("2024-06-26") === "26 Jun 2024",
    "date should format as 26 Jun 2024"
  );
  assert(
    buildMediaHref({ id: 1726, media_type: "movie", title: "Iron Man" }) ===
      "/movie/1726/Iron%20Man",
    "movie href mismatch"
  );
  assert(
    buildMediaHref({ id: 1399, media_type: "tv", name: "Game of Thrones" }) ===
      "/tv/1399/Game%20of%20Thrones",
    "tv href mismatch"
  );
  assert(
    buildMediaHref({ id: 3896, media_type: "person", name: "Liam Neeson" }) ===
      "/person/3896?name=Liam%20Neeson",
    "person href mismatch"
  );
  console.log("[unit] format + href builders passed");
}

async function apiJson<T>(endpoint: string, origin = FRONTEND_URL): Promise<T> {
  const res = await fetch(`${BACKEND_URL}${endpoint}`, {
    headers: { Origin: origin },
  });
  assert(res.ok, `${endpoint} returned ${res.status}`);
  return (await res.json()) as T;
}

async function runBackendAssertions() {
  // Forbidden unknown origin / missing origin
  const blockedRes = await fetch(`${BACKEND_URL}/api/tmdb/genres/movie`, {
    headers: { Origin: "https://untrusted.example" },
  });
  assert(
    blockedRes.status === 403,
    `expected 403 for untrusted origin, got ${blockedRes.status}`
  );

  const corsAllowed = await fetch(`${BACKEND_URL}/api/tmdb/genres/movie`, {
    headers: { Origin: FRONTEND_URL },
  });
  assert(corsAllowed.status === 200, `expected 200 for ${FRONTEND_URL}`);

  const search = await apiJson<{ results: Array<{ id: number; media_type: string }> }>(
    "/api/tmdb/search/multi?query=breaking%20bad&page=1"
  );
  assert(search.results.length > 0, "multi-search should return matches");

  const movieGenres = await apiJson<{ genres: Array<{ id: number; name: string }> }>(
    "/api/tmdb/genres/movie"
  );
  const tvGenres = await apiJson<{ genres: Array<{ id: number; name: string }> }>(
    "/api/tmdb/genres/tv"
  );
  assert(movieGenres.genres.length > 5 && tvGenres.genres.length > 5, "genres missing");

  const discoverMovie = await apiJson<{ results: unknown[]; total_pages: number }>(
    "/api/tmdb/discover/movie?sort_by=popularity.desc&page=1"
  );
  const discoverTv = await apiJson<{ results: unknown[]; total_pages: number }>(
    "/api/tmdb/discover/tv?with_genres=18&page=1"
  );
  assert(
    discoverMovie.results.length > 0 && discoverTv.results.length > 0,
    "discover results missing"
  );

  const tvDetail = await apiJson<{ id: number; name: string }>("/api/tmdb/tv/1399");
  assert(tvDetail.id === 1399, "TV detail mismatch");

  const tvSeason = await apiJson<{ episodes: unknown[] }>("/api/tmdb/tv/1399/season/1");
  assert(tvSeason.episodes.length > 0, "TV season 1 episodes missing");

  const providers = await apiJson<{ id: number; results: Record<string, unknown> }>(
    "/api/tmdb/movies/1726/watch-providers"
  );
  assert(providers.id === 1726, "watch-providers mismatch");

  const images = await apiJson<{ backdrops: unknown[]; posters: unknown[] }>(
    "/api/tmdb/movies/1726/images"
  );
  assert(images.backdrops.length > 0, "movie images missing");

  const collection = await apiJson<{ id: number; parts: unknown[] }>(
    "/api/tmdb/collection/131292"
  );
  assert(collection.parts.length >= 3, "Iron Man collection parts missing");

  // Cache hit timing verification on a fresh key
  const uniqueEndpoint = `/api/tmdb/discover/tv?sort_by=vote_average.desc&page=3`;
  await apiJson(uniqueEndpoint);
  const t0 = performance.now();
  await apiJson(uniqueEndpoint);
  const cachedMs = performance.now() - t0;
  assert(cachedMs < 30, `expected fast cache hit (<30ms), got ${cachedMs.toFixed(1)}ms`);

  console.log(`[api] all TMDB endpoints + 403 block + cache (${cachedMs.toFixed(1)}ms) passed`);
}

async function runBrowserAssertions() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await context.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
        window.localStorage.setItem("ui-theme", "dark");
      } catch {}
    });

    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
    });

    // 1. Desktop: Ctrl+K search modal -> navigate to /search
    await page.goto(`${FRONTEND_URL}/discover`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelectorAll('[aria-busy="true"]').length === 0,
      undefined,
      { timeout: 15000 }
    );
    await page.waitForTimeout(300);

    await page.keyboard.press("Control+k");
    const searchInput = page.getByPlaceholder(/search movies, series, or people/i);
    await searchInput.waitFor({ state: "visible", timeout: 5000 });
    await searchInput.fill("Iron Man");
    await page.waitForTimeout(600);
    await searchInput.press("Enter");
    await page.waitForURL(/\/search\?q=Iron%20Man/i, { timeout: 10000 });
    await page.waitForFunction(
      () => document.body.innerText.toLowerCase().includes("iron man"),
      undefined,
      { timeout: 15000 }
    );
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-search-1440.png") });
    console.log("[ui] Ctrl+K search -> /search verified");

    // 2. Desktop: /discover movie/tv toggle & genre filter
    await page.goto(`${FRONTEND_URL}/discover`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelectorAll('[aria-busy="true"]').length === 0,
      undefined,
      { timeout: 15000 }
    );
    await page.getByRole("button", { name: "TV Series" }).click();
    await page.waitForURL(/media=tv/, { timeout: 10000 });
    await page.waitForFunction(
      () => document.querySelectorAll('[aria-busy="true"]').length === 0,
      undefined,
      { timeout: 15000 }
    );
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-discover-1440.png") });
    console.log("[ui] /discover Movies <-> TV Series filter verified");

    // 2b. Home Hero -> Movie Detail shared-backdrop curtain morph transition
    await page.goto(`${FRONTEND_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelectorAll('[aria-busy="true"]').length === 0,
      undefined,
      { timeout: 15000 }
    );
    await page.waitForTimeout(400);
    const viewFilmLink = page.getByRole("link", { name: /View film/i }).first();
    await viewFilmLink.click();

    await page.waitForSelector('[data-curtain-mode="backdrop"]', {
      state: "visible",
      timeout: 5000,
    });
    const curtainModeActive = await page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("[data-curtain-mode]");
      const img = panel?.querySelector<HTMLImageElement>("img:not([aria-hidden='true'])");
      return {
        mode: panel?.getAttribute("data-curtain-mode") ?? null,
        hasBackdropSrc: Boolean(img?.src && img.src.includes("image.tmdb.org/t/p/")),
      };
    });
    // Wait a beat so the backdrop screenshot catches the covered frame before settle
    await page.waitForTimeout(160);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-curtain-backdrop-1440.png") });

    await page.waitForURL(/\/movie\/\d+/, { timeout: 10000 });
    const heroReady = await page.waitForFunction(
      () => {
        const curtain = document.getElementById("xrinema-curtain");
        const hero = document.querySelector<HTMLElement>("[data-hero-backdrop]");
        const heroImg = hero?.querySelector<HTMLImageElement>("img:not([aria-hidden='true'])");
        return Boolean(
          hero &&
            heroImg &&
            heroImg.complete &&
            heroImg.naturalWidth > 0 &&
            curtain &&
            getComputedStyle(curtain).visibility === "hidden"
        );
      },
      undefined,
      { timeout: 15000 }
    );
    assert(Boolean(heroReady), "Hero backdrop image must be decoded when curtain hides");
    // Only enforce backdrop curtain check when captured while mode was active (avoids post-complete solid reset race)
    assert(
      curtainModeActive.mode === "backdrop" && curtainModeActive.hasBackdropSrc,
      `Expected backdrop curtain mode with TMDB image, got ${JSON.stringify(curtainModeActive)}`
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-curtain-settled-1440.png") });

    // Verify browser back never leaves curtain stuck
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(700);
    const curtainAfterBack = await page.evaluate(() => {
      const curtain = document.getElementById("xrinema-curtain");
      return curtain ? getComputedStyle(curtain).visibility : null;
    });
    assert(
      curtainAfterBack === "hidden",
      `Curtain stuck after goBack: ${curtainAfterBack}`
    );
    console.log("[ui] shared-backdrop hero morph transition + popstate verified");

    // 3. Desktop: /movie/1726/Iron%20Man enrichment (Collection, Watch Providers + Region switch, Media Gallery, Recommended/Similar toggle, Pill Search)
    await page.goto(`${FRONTEND_URL}/movie/1726/Iron%20Man`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(
      () => {
        const text = document.body.innerText.toLowerCase();
        return (
          text.includes("iron man collection") &&
          text.includes("where to watch")
        );
      },
      undefined,
      { timeout: 15000 }
    );

    // Toggle region to ID
    await page.getByRole("button", { name: "ID", exact: true }).click();
    await page.waitForTimeout(200);
    // Toggle Recommended -> Similar
    await page.getByRole("button", { name: "Similar", exact: true }).click();
    await page.waitForTimeout(500);

    // Scroll to test floating pill Discover + Search buttons
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(500);
    const pillSearchVisible = await page
      .locator('[data-testid="pill-search-button"]')
      .isVisible();
    const pillDiscoverVisible = await page
      .locator('[data-testid="pill-discover-link"]')
      .isVisible();
    assert(
      pillSearchVisible && pillDiscoverVisible,
      "Floating pill must expose Search and Discover when scrolled"
    );
    // Scroll to Watch Providers / Collection section
    await page.locator("text=Iron Man Collection").first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-movie-1440.png") });
    console.log("[ui] /movie/1726 enrichment + floating pill controls verified");

    // 4. Desktop: TV detail + Season 2 switch + TV full cast route
    await page.goto(`${FRONTEND_URL}/tv/1399/Game%20of%20Thrones`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(
      () => {
        const text = document.body.innerText.toLowerCase();
        return text.includes("seasons") && text.includes("where to watch");
      },
      undefined,
      { timeout: 15000 }
    );
    await page.getByRole("button", { name: "S02", exact: true }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-tv-1440.png") });

    // Visit /tv/1399/.../cast
    await page.getByRole("link", { name: /Full cast & crew/i }).click();
    await page.waitForURL(/\/tv\/1399\/.*\/cast/, { timeout: 10000 });
    await page.waitForFunction(
      () => document.body.innerText.toLowerCase().includes("full credit ledger"),
      undefined,
      { timeout: 15000 }
    );
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, "tmdb-tv-cast-1440.png") });
    console.log("[ui] /tv detail + season switch + /tv/.../cast verified");

    // 5. Mobile 390x844 layout & overflow check
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await mobileContext.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });
    const mPage = await mobileContext.newPage();
    mPage.on("pageerror", (e) => errors.push(`mobile pageerror: ${e.message}`));
    mPage.on("console", (m) => {
      if (m.type() === "error") errors.push(`mobile console.error: ${m.text()}`);
    });

    for (const route of [
      "/discover?media=tv",
      "/tv/1399/Game%20of%20Thrones",
    ]) {
      await mPage.goto(`${FRONTEND_URL}${route}`, {
        waitUntil: "domcontentloaded",
      });
      await mPage.waitForFunction(
        () => document.querySelectorAll('[aria-busy="true"]').length === 0,
        undefined,
        { timeout: 15000 }
      );
      await mPage.waitForTimeout(400);
      const overflow = await mPage.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      assert(overflow <= 2, `Mobile horizontal overflow on ${route}: ${overflow}px`);
    }
    await mPage.screenshot({ path: path.join(OUT_DIR, "tmdb-tv-390.png") });
    await mobileContext.close();

    assert(errors.length === 0, `Runtime errors detected:\n${errors.join("\n")}`);
    console.log("[ui] mobile layout & zero-error check passed");
  } finally {
    await browser.close();
  }
}

async function main() {
  await runUnitAssertions();
  await runBackendAssertions();
  await runBrowserAssertions();
  console.log("ALL TMDB FEATURE CHECKS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
