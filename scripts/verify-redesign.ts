import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:4173";
const OUT_DIR = path.resolve(process.cwd(), "redesign-proof");

const ROUTES = [
  { slug: "home", path: "/" },
  { slug: "movie-detail", path: "/movie/1726/Iron%20Man" },
  { slug: "movie-credits", path: "/movie/1726/Iron%20Man/cast" },
  { slug: "person", path: "/person/9048?name=Clark%20Gregg" },
  { slug: "filmography", path: "/person/9048/more-movie?name=Clark%20Gregg" },
] as const;

const SCROLL_PCTS = [0, 25, 50, 75, 100] as const;

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function waitForRouteDataReady(page: Page, slug: string) {
  await page.waitForFunction(
    () => document.querySelectorAll('[aria-busy="true"]').length === 0,
    undefined,
    { timeout: 15000 }
  );
  if (slug === "home") {
    await page.waitForSelector("#trending article", { timeout: 15000 });
    await page.waitForSelector("#top-rated a", { timeout: 15000 });
    await page.waitForSelector("#upcoming article", { timeout: 15000 });
  } else if (slug === "movie-detail") {
    await page.waitForSelector("h1", { timeout: 15000 });
    await page.waitForSelector('[data-count-final]', { timeout: 15000 });
  } else if (slug === "person" || slug === "filmography") {
    await page.waitForSelector("h1", { timeout: 15000 });
    await page.waitForFunction(
      () => {
        const t = document.body.innerText.toLowerCase();
        return t.includes("film") && t.includes("credits");
      },
      undefined,
      { timeout: 15000 }
    );
  }
  await page.waitForTimeout(450);
}

async function captureScrollStops(
  page: Page,
  width: number,
  height: number,
  slug: string
) {
  const maxScroll = await page.evaluate(() =>
    Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  );
  const overflows: { pct: number; scrollWidth: number }[] = [];

  for (const pct of SCROLL_PCTS) {
    const y = Math.round((maxScroll * pct) / 100);
    await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
    await page.waitForTimeout(450);
    await page
      .waitForFunction(
        () =>
          Array.from(document.querySelectorAll("img")).every((img) => {
            const r = img.getBoundingClientRect();
            const isShown = r.width > 0 && r.height > 0;
            const inView = r.bottom > -200 && r.top < window.innerHeight + 200;
            return !isShown || !inView || img.complete;
          }),
        undefined,
        { timeout: 3000 }
      )
      .catch(() => {});
    await page.waitForTimeout(200);

    if (width === 390) {
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > 390) {
        overflows.push({ pct, scrollWidth: sw });
      }
    }

    const shotName = `${slug}-${width}-${pct}.png`;
    await page.screenshot({
      path: path.join(OUT_DIR, shotName),
      fullPage: false,
    });
  }

  return { maxScroll, overflows };
}

async function verifyDesktopPinningAndInteractions(page: Page) {
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  await waitForRouteDataReady(page, "home");

  // Check formatted hero + switcher
  const heroTitleBefore = await page.locator("#hero h1").innerText();
  const secondThumb = page.locator("#hero button[aria-pressed]").first();
  await secondThumb.click();
  await page.waitForTimeout(300);
  const heroTitleAfter = await page.locator("#hero h1").innerText();
  assert(
    heroTitleAfter !== heroTitleBefore,
    `Expected Hero switcher to change title (${heroTitleBefore} -> ${heroTitleAfter})`
  );
  // Reset back to #1
  const resetBtn = page.getByRole("button", { name: "Reset #01" });
  if ((await resetBtn.count()) > 0) {
    await resetBtn.click();
    await page.waitForTimeout(250);
  }

  // Check Hero pinning at y=0 and y=300: #hero stays at top===0 while #trending rises
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  const heroPinA = await page.evaluate(() => ({
    heroTop: document.getElementById("hero")!.getBoundingClientRect().top,
    trendingTop: document.getElementById("trending")!.getBoundingClientRect().top,
  }));

  await page.evaluate(() => window.scrollTo(0, 320));
  await page.waitForTimeout(250);
  const heroPinB = await page.evaluate(() => ({
    heroTop: document.getElementById("hero")!.getBoundingClientRect().top,
    trendingTop: document.getElementById("trending")!.getBoundingClientRect().top,
  }));
  assert(
    Math.abs(heroPinA.heroTop) <= 2 && Math.abs(heroPinB.heroTop) <= 2,
    `Hero did not stay pinned across scroll (topA=${heroPinA.heroTop}, topB=${heroPinB.heroTop})`
  );
  assert(
    heroPinB.trendingTop < heroPinA.trendingTop,
    `Expected #trending to slide up over pinned Hero (${heroPinA.trendingTop} -> ${heroPinB.trendingTop})`
  );

  // Check Trending horizontal pin: find where #trending top === 0, then advance 350px
  const trendingStartY = await page.evaluate(
    () => document.getElementById("trending")!.getBoundingClientRect().top + window.scrollY
  );
  await page.evaluate((y) => window.scrollTo(0, y + 80), trendingStartY);
  await page.waitForTimeout(300);
  const hPinA = await page.evaluate(() => ({
    sectionTop: document.getElementById("trending")!.getBoundingClientRect().top,
    firstCardLeft: document
      .querySelector("#trending article")!
      .getBoundingClientRect().left,
  }));

  await page.evaluate((y) => window.scrollTo(0, y + 480), trendingStartY);
  await page.waitForTimeout(300);
  const hPinB = await page.evaluate(() => ({
    sectionTop: document.getElementById("trending")!.getBoundingClientRect().top,
    firstCardLeft: document
      .querySelector("#trending article")!
      .getBoundingClientRect().left,
  }));

  assert(
    Math.abs(hPinA.sectionTop) <= 4 && Math.abs(hPinB.sectionTop) <= 4,
    `Trending section did not pin at viewport top (topA=${hPinA.sectionTop}, topB=${hPinB.sectionTop})`
  );
  assert(
    hPinB.firstCardLeft < hPinA.firstCardLeft - 40,
    `Trending horizontal track did not translate horizontally while pinned (${hPinA.firstCardLeft} -> ${hPinB.firstCardLeft})`
  );

  // Capture Trending mid-pin screenshot for proof
  await page.screenshot({
    path: path.join(OUT_DIR, "proof-home-trending-pinned.png"),
    fullPage: false,
  });

  // Check Top Rated -> Upcoming overlap
  const topRatedRectDoc = await page.evaluate(() => {
    const tr = document.getElementById("top-rated")!;
    const r = tr.getBoundingClientRect();
    return { docBottom: r.bottom + window.scrollY, vh: window.innerHeight };
  });
  const overlapStartY = Math.max(0, topRatedRectDoc.docBottom - topRatedRectDoc.vh + 220);
  await page.evaluate((y) => window.scrollTo(0, y), overlapStartY);
  await page.waitForTimeout(350);
  const overlapSample = await page.evaluate(() => {
    const tr = document.getElementById("top-rated")!.getBoundingClientRect();
    const up = document.getElementById("upcoming")!.getBoundingClientRect();
    return {
      topRatedTop: tr.top,
      topRatedBottom: tr.bottom,
      upcomingTop: up.top,
      overlapPx: tr.bottom - up.top,
    };
  });
  assert(
    overlapSample.overlapPx > 50,
    `Expected Upcoming to overlap pinned Top Rated (overlapPx=${overlapSample.overlapPx})`
  );
  await page.screenshot({
    path: path.join(OUT_DIR, "proof-home-overlap.png"),
    fullPage: false,
  });

  // Verify Movie Detail formatting & Person bio/filters
  await page.goto(`${BASE_URL}/movie/1726/Iron%20Man`, { waitUntil: "domcontentloaded" });
  await waitForRouteDataReady(page, "movie-detail");
  await page.locator('[data-count-final]').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(1350);
  const movieText = (await page.evaluate(() => document.body.innerText)).toLowerCase();
  assert(movieText.includes("$140m"), "Expected compact budget '$140M'");
  assert(movieText.includes("$585m"), "Expected compact revenue '$585M'");
  assert(movieText.includes("2h 6m"), "Expected runtime '2h 6m'");
  assert(movieText.includes("english"), "Expected language 'English'");

  await page.goto(`${BASE_URL}/person/9048?name=Clark%20Gregg`, {
    waitUntil: "domcontentloaded",
  });
  await waitForRouteDataReady(page, "person");
  const personStats = await page.evaluate(() => {
    const text = document.body.innerText;
    return {
      hasFilm: text.includes("Film"),
      hasCredits: text.includes("Credits"),
      rowCount: document.querySelectorAll("section a[href^='/movie/']").length,
    };
  });
  assert(
    personStats.rowCount >= 5,
    `Expected real filmography links on Person page, got ${personStats.rowCount}`
  );

  // Toggle bio expand button if present
  const bioBtn = page.getByRole("button", { name: /biography/i });
  if ((await bioBtn.count()) > 0) {
    await bioBtn.click();
    await page.waitForTimeout(550);
    const expanded = await bioBtn.getAttribute("aria-expanded");
    assert(expanded === "true", "Expected biography aria-expanded='true'");
  }

  return {
    heroPinA,
    heroPinB,
    hPinA,
    hPinB,
    overlapSample,
    personFilmLinks: personStats.rowCount,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  try {
    // 1. Desktop 1440x900 across all 5 routes at 0/25/50/75/100% + pin/overlap/data assertions
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await desktopCtx.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });
    const desktopPage = await desktopCtx.newPage();
    desktopPage.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`[1440] ${m.text()}`);
    });
    desktopPage.on("pageerror", (e) => pageErrors.push(`[1440] ${e.message}`));

    const desktopReport: Record<string, { maxScroll: number }> = {};
    for (const r of ROUTES) {
      await desktopPage.goto(`${BASE_URL}${r.path}`, { waitUntil: "domcontentloaded" });
      await waitForRouteDataReady(desktopPage, r.slug);
      const { maxScroll } = await captureScrollStops(desktopPage, 1440, 900, r.slug);
      desktopReport[r.slug] = { maxScroll };
    }

    const pinAndDataProof = await verifyDesktopPinningAndInteractions(desktopPage);
    await desktopCtx.close();

    // 2. Mobile 390x844 across all 5 routes at 0/25/50/75/100% + zero horizontal overflow assertion
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    await mobileCtx.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });
    const mobilePage = await mobileCtx.newPage();
    mobilePage.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`[390] ${m.text()}`);
    });
    mobilePage.on("pageerror", (e) => pageErrors.push(`[390] ${e.message}`));

    const mobileOverflowReport: Record<string, { maxScroll: number; overflows: unknown[] }> = {};
    for (const r of ROUTES) {
      await mobilePage.goto(`${BASE_URL}${r.path}`, { waitUntil: "domcontentloaded" });
      await waitForRouteDataReady(mobilePage, r.slug);
      const { maxScroll, overflows } = await captureScrollStops(
        mobilePage,
        390,
        844,
        r.slug
      );
      assert(
        overflows.length === 0,
        `Horizontal overflow detected at 390px on ${r.slug}: ${JSON.stringify(overflows)}`
      );
      mobileOverflowReport[r.slug] = { maxScroll, overflows };
    }
    await mobileCtx.close();

    assert(
      consoleErrors.length === 0 && pageErrors.length === 0,
      `Runtime errors detected: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`
    );

    console.log(
      JSON.stringify(
        {
          ok: true,
          desktopReport,
          mobileOverflowReport,
          pinAndDataProof,
          screenshotsCount: ROUTES.length * SCROLL_PCTS.length * 2 + 2,
          consoleErrors,
          pageErrors,
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
