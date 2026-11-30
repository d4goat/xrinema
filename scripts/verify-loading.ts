import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:4173";
const OUT_DIR = path.resolve(process.cwd(), "loading-proof");

interface CheckResult {
  name: string;
  passed: boolean;
  details: string;
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function applySlow3G(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    downloadThroughput: (400 * 1024) / 8,
    uploadThroughput: (400 * 1024) / 8,
    latency: 400,
  });
}

async function assertLoadingDom(page: Page, routeLabel: string) {
  await page.waitForSelector('[aria-busy="true"]', { timeout: 25000 });
  await page.waitForFunction(
    () => {
      const progressEl = document.querySelector('[data-testid="route-progress"]');
      const bar = document.querySelector<HTMLElement>(".xrinema-route-progress__bar");
      return (
        progressEl?.getAttribute("data-active") === "true" &&
        bar != null &&
        Number(bar.style.opacity || "0") > 0
      );
    },
    { timeout: 25000 }
  );
  const stats = await page.evaluate(() => {
    const busyEls = Array.from(document.querySelectorAll('[aria-busy="true"]'));
    const skeletonEls = Array.from(document.querySelectorAll(".xrinema-skeleton"));
    const focusableSkeletons = skeletonEls.filter(
      (el) => el.getAttribute("tabindex") !== "-1"
    );
    const bodyText = document.body.innerText || "";
    const textLoaderHit =
      /Loading\.\.\.|Please wait|Error loading|Loading movie|Loading person|Loading more/i.test(
        bodyText
      );
    const progressEl = document.querySelector('[data-testid="route-progress"]');
    const progressBarEl = document.querySelector<HTMLElement>(
      ".xrinema-route-progress__bar"
    );
    return {
      busyCount: busyEls.length,
      skeletonCount: skeletonEls.length,
      focusableSkeletonCount: focusableSkeletons.length,
      textLoaderHit,
      progressActive: progressEl?.getAttribute("data-active"),
      progressOpacity: progressBarEl?.style.opacity,
      progressTransform: progressBarEl?.style.transform,
      htmlClass: document.documentElement.className,
    };
  });

  assert(
    stats.busyCount > 0,
    `${routeLabel}: expected [aria-busy="true"] loading region`
  );
  assert(
    stats.skeletonCount > 0,
    `${routeLabel}: expected .xrinema-skeleton primitives in DOM`
  );
  assert(
    stats.focusableSkeletonCount === 0,
    `${routeLabel}: skeletons must stay out of tab order (tabIndex=-1)`
  );
  assert(
    !stats.textLoaderHit,
    `${routeLabel}: found forbidden text-only loader string in body`
  );
  assert(
    stats.progressActive === "true",
    `${routeLabel}: expected RouteProgress [data-active="true"] while fetching`
  );
  return stats;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const results: CheckResult[] = [];

  try {
    // 1. Slow 3G + delayed API loading verification across ALL 5 routes
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });

    await context.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });

    await context.route("**/api/tmdb/**", async (route) => {
      await new Promise((r) => setTimeout(r, 4500));
      await route.continue().catch(() => {});
    });

    const page = await context.newPage();
    await applySlow3G(page);

    const routesToTest = [
      {
        name: "Route / (Home) loading state",
        url: `${BASE_URL}/`,
        scrollY: 750,
        shot: "01-home-loading.png",
      },
      {
        name: "Route /movie/:id/:title loading state",
        url: `${BASE_URL}/movie/1726/Iron%20Man`,
        scrollY: 0,
        shot: "02-movie-detail-loading.png",
      },
      {
        name: "Route /movie/:id/:title/cast loading state",
        url: `${BASE_URL}/movie/1726/Iron%20Man/cast`,
        scrollY: 0,
        shot: "03-movie-credits-loading.png",
      },
      {
        name: "Route /person/:id loading state",
        url: `${BASE_URL}/person/9048?name=Clark%20Gregg`,
        scrollY: 0,
        shot: "04-cast-detail-loading.png",
      },
      {
        name: "Route /person/:id/more-movie loading state",
        url: `${BASE_URL}/person/9048/more-movie?name=Clark%20Gregg`,
        scrollY: 0,
        shot: "05-filmography-loading.png",
      },
    ];

    for (const r of routesToTest) {
      await page.goto(r.url, { waitUntil: "domcontentloaded" });
      if (r.scrollY > 0) {
        await page.evaluate((y) => window.scrollTo(0, y), r.scrollY);
      }
      const stats = await assertLoadingDom(page, r.name);
      await page.screenshot({
        path: path.join(OUT_DIR, r.shot),
        fullPage: false,
      });
      results.push({
        name: r.name,
        passed: true,
        details: `skeletons=${stats.skeletonCount}, busy=${stats.busyCount}, progressActive=${stats.progressActive}, shot=${r.shot}`,
      });
    }

    await context.close();

    // Also verify Light Mode theme works on loading skeletons
    const lightContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await lightContext.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
        window.localStorage.setItem("ui-theme", "light");
      } catch {}
    });
    await lightContext.route("**/api/tmdb/**", async (route) => {
      await new Promise((r) => setTimeout(r, 4500));
      await route.continue().catch(() => {});
    });
    const lightPage = await lightContext.newPage();
    await applySlow3G(lightPage);
    await lightPage.goto(`${BASE_URL}/movie/1726/Iron%20Man`, {
      waitUntil: "domcontentloaded",
    });
    const lightStats = await assertLoadingDom(lightPage, "Light mode movie detail");
    assert(
      lightStats.htmlClass.includes("light"),
      `Expected html to have light class, got: ${lightStats.htmlClass}`
    );
    await lightPage.screenshot({
      path: path.join(OUT_DIR, "06-light-mode-loading.png"),
      fullPage: false,
    });
    results.push({
      name: "Light mode skeleton rendering",
      passed: true,
      details: `skeletons=${lightStats.skeletonCount}, htmlClass=${lightStats.htmlClass}, shot=06-light-mode-loading.png`,
    });
    await lightContext.close();

    // 2. Loaded state check on / (TmdbImage crossfade + no stuck skeletons)
    const liveContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await liveContext.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });
    const livePage = await liveContext.newPage();
    await livePage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await livePage.evaluate(() => window.scrollTo(0, 750));
    await livePage.waitForTimeout(1200);
    const liveStats = await livePage.evaluate(() => {
      const busy = document.querySelectorAll('[aria-busy="true"]').length;
      const imgs = Array.from(document.querySelectorAll("img"));
      const broken = imgs.filter(
        (img) => img.complete && img.naturalWidth === 0
      ).length;
      return { busy, imgCount: imgs.length, broken };
    });
    assert(
      liveStats.busy === 0,
      `Expected 0 busy skeletons after home finishes loading, got ${liveStats.busy}`
    );
    assert(
      liveStats.broken === 0,
      `Expected 0 broken images on loaded home, got ${liveStats.broken}`
    );
    await livePage.screenshot({
      path: path.join(OUT_DIR, "07-home-loaded.png"),
      fullPage: false,
    });
    results.push({
      name: "Loaded state content swap & TmdbImage",
      passed: true,
      details: `imgs=${liveStats.imgCount}, broken=${liveStats.broken}, remainingBusy=${liveStats.busy}, shot=07-home-loaded.png`,
    });
    await liveContext.close();

    // 3. Blocked API error state + Retry recovery
    const errContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await errContext.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });
    let blockApi = true;
    await errContext.route("**/api/tmdb/**", async (route) => {
      if (blockApi) {
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });
    const errPage = await errContext.newPage();
    await errPage.goto(`${BASE_URL}/movie/1726/Iron%20Man`, {
      waitUntil: "domcontentloaded",
    });
    await errPage.waitForSelector('[data-testid="error-state"]', {
      timeout: 8000,
    });
    await errPage.screenshot({
      path: path.join(OUT_DIR, "08-error-state.png"),
      fullPage: false,
    });

    // Unblock API and verify Retry button recovers
    blockApi = false;
    await errPage.getByRole("button", { name: "Retry" }).click();
    await errPage.waitForSelector("h2:has-text('Iron Man')", {
      timeout: 12000,
    });
    await errPage.waitForFunction(
      () => document.querySelectorAll('[data-testid="error-state"]').length === 0,
      { timeout: 12000 }
    );
    const recoveredErrorCount = await errPage
      .locator('[data-testid="error-state"]')
      .count();
    assert(recoveredErrorCount === 0, "ErrorState remained visible after retry");

    results.push({
      name: "Blocked API ErrorState & Retry refetch",
      passed: true,
      details: "Rendered ErrorState on aborted API and recovered on Retry click; shot=08-error-state.png",
    });
    await errContext.close();

    console.log(JSON.stringify({ ok: true, results }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
