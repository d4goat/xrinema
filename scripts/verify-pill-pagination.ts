import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:4173";
const OUT_DIR = path.resolve(process.cwd(), "redesign-proof");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await context.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
        window.localStorage.setItem("ui-theme", "light");
      } catch {}
    });

    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });

    // 1. Person page (Liam Neeson, ~261 credits) — test floating pill on scroll > 30 + full-height sticky portrait + Filmography pagination
    await page.goto(`${BASE_URL}/person/3896?name=Liam%20Neeson`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[aria-busy="true"]').length === 0 &&
        document.querySelector('[data-testid="editorial-pagination"]') !== null,
      undefined,
      { timeout: 15000 }
    );
    await page.waitForTimeout(500);

    // At scrollY = 0 (<= 30): top navbar visible, floating pill hidden
    const topState = await page.evaluate(() => {
      const topBar = document.querySelector<HTMLElement>('[data-testid="top-navbar-bar"]');
      const pill = document.querySelector<HTMLElement>('[data-testid="floating-navbar-pill"]');
      return {
        scrollY: window.scrollY,
        topOpacity: topBar ? getComputedStyle(topBar).opacity : null,
        pillOpacity: pill ? getComputedStyle(pill).opacity : null,
        pillZ: pill ? getComputedStyle(pill).zIndex : null,
      };
    });
    assert(topState.topOpacity === "1", `Top navbar expected visible at y=0, got ${topState.topOpacity}`);
    assert(topState.pillOpacity === "0", `Floating pill expected hidden at y=0, got ${topState.pillOpacity}`);
    assert(topState.pillZ === "999", `Floating pill expected z-index 999, got ${topState.pillZ}`);

    // Scroll > 30 into Biography / Known For: floating pill should appear at top-right z=999 and portrait should touch top=0
    await page.evaluate(() => window.scrollTo(0, 320));
    await page.waitForTimeout(600);

    const scrolledState = await page.evaluate(() => {
      const topBar = document.querySelector<HTMLElement>('[data-testid="top-navbar-bar"]');
      const pill = document.querySelector<HTMLElement>('[data-testid="floating-navbar-pill"]');
      const aside = document.querySelector<HTMLElement>("aside");
      const pillRect = pill?.getBoundingClientRect();
      const asideRect = aside?.getBoundingClientRect();
      return {
        scrollY: window.scrollY,
        topOpacity: topBar ? getComputedStyle(topBar).opacity : null,
        pillOpacity: pill ? getComputedStyle(pill).opacity : null,
        pillZ: pill ? getComputedStyle(pill).zIndex : null,
        pillRect: pillRect
          ? { top: pillRect.top, right: pillRect.right, width: pillRect.width, height: pillRect.height }
          : null,
        asideTop: asideRect?.top ?? null,
      };
    });
    assert(scrolledState.topOpacity === "0", `Top bar should retract at scrollY > 30, got ${scrolledState.topOpacity}`);
    assert(scrolledState.pillOpacity === "1", `Floating pill should be visible at scrollY > 30, got ${scrolledState.pillOpacity}`);
    assert(scrolledState.pillZ === "999", `Floating pill zIndex mismatch: ${scrolledState.pillZ}`);
    assert(
      scrolledState.pillRect !== null &&
        scrolledState.pillRect.top >= 8 &&
        scrolledState.pillRect.top <= 28 &&
        scrolledState.pillRect.right >= 1350 &&
        scrolledState.pillRect.width < 240,
      `Floating pill geometry invalid: ${JSON.stringify(scrolledState.pillRect)}`
    );
    assert(
      scrolledState.asideTop !== null && Math.abs(scrolledState.asideTop) <= 1,
      `Sticky portrait should touch viewport top=0 when scrolled, got ${scrolledState.asideTop}`
    );

    await page.screenshot({
      path: path.join(OUT_DIR, "proof-person-pill-navbar.png"),
      fullPage: false,
    });

    // Test Menu inside Floating Pill opens cleanly & Escape closes + restores focus
    await page.locator('[data-testid="floating-navbar-pill"] button[aria-controls="cinema-menu-overlay"]').click();
    await page.waitForSelector("#cinema-menu-overlay", { state: "visible", timeout: 5000 });
    await page.keyboard.press("Escape");
    await page.waitForSelector("#cinema-menu-overlay", { state: "hidden", timeout: 5000 });

    // Scroll to Pagination in Person Filmography and verify Page 1 -> Page 2 + filter reset
    const paginator = page.locator('[data-testid="editorial-pagination"]');
    await paginator.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);

    const page1Summary = await paginator.locator("p").innerText();
    assert(
      page1Summary.toLowerCase().includes("showing 1–20 of"),
      `Expected page 1 summary 'Showing 1–20 of ...', got '${page1Summary}'`
    );

    await page.screenshot({
      path: path.join(OUT_DIR, "proof-person-pagination-page1.png"),
      fullPage: false,
    });

    await paginator.getByRole("button", { name: "Page 2" }).click();
    await page.waitForTimeout(350);
    const page2Summary = await paginator.locator("p").innerText();
    assert(
      page2Summary.toLowerCase().includes("showing 21–40 of"),
      `Expected page 2 summary 'Showing 21–40 of ...', got '${page2Summary}'`
    );

    await page.screenshot({
      path: path.join(OUT_DIR, "proof-person-pagination-page2.png"),
      fullPage: false,
    });

    // Switching media filter should reset back to page 1 cleanly
    await page.getByRole("button", { name: "Film", exact: true }).click();
    await page.waitForTimeout(250);
    const filmResetSummary = await paginator.locator("p").innerText();
    assert(
      filmResetSummary.toLowerCase().includes("showing 1–"),
      `Expected filter change to reset pagination to page 1, got '${filmResetSummary}'`
    );

    // 2. Movie Cast page (/movie/1726/Iron%20Man/cast) — verify pagination on Billed Cast (65 cast)
    await page.goto(`${BASE_URL}/movie/1726/Iron%20Man/cast`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector('[data-testid="editorial-pagination"]', { timeout: 15000 });
    await page.waitForTimeout(350);
    const castPaginator = page.locator('[data-testid="editorial-pagination"]');
    await castPaginator.scrollIntoViewIfNeeded();
    const castPage1 = await castPaginator.locator("p").innerText();
    assert(
      castPage1.toLowerCase().includes("showing 1–20 of"),
      `Expected Cast ledger page 1 summary, got '${castPage1}'`
    );
    await castPaginator.getByRole("button", { name: "Page 2" }).click();
    await page.waitForTimeout(300);
    const castPage2 = await castPaginator.locator("p").innerText();
    assert(
      castPage2.toLowerCase().includes("showing 21–40 of"),
      `Expected Cast ledger page 2 summary, got '${castPage2}'`
    );

    // 3. Navbar fullscreen menu wheel/touchpad scroll when Lenis is active & locked
    const menuPage = await context.newPage();
    await menuPage.setViewportSize({ width: 1280, height: 560 });
    menuPage.on("pageerror", (e) => errors.push(e.message));
    await menuPage.goto(`${BASE_URL}/person/3896?name=Liam%20Neeson`, {
      waitUntil: "domcontentloaded",
    });
    await menuPage.waitForFunction(
      () => document.documentElement.classList.contains("lenis"),
      undefined,
      { timeout: 10000 }
    );
    const beforeMenuY = await menuPage.evaluate(() => window.scrollY);
    await menuPage.locator('[data-testid="top-navbar-bar"] button[aria-label="Open navigation menu"]').click();
    await menuPage.waitForSelector("#cinema-menu-overlay", { state: "visible", timeout: 5000 });
    await menuPage.waitForTimeout(800);

    await menuPage.mouse.move(640, 300);
    await menuPage.mouse.wheel(0, 320);
    await menuPage.waitForTimeout(300);

    const menuScrollState = await menuPage.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cinema-menu-overlay > div");
      return {
        lenisStopped: document.documentElement.classList.contains("lenis-stopped"),
        scrollHeight: panel?.scrollHeight ?? 0,
        clientHeight: panel?.clientHeight ?? 0,
        panelScrollTop: panel?.scrollTop ?? 0,
        windowScrollY: window.scrollY,
      };
    });
    assert(menuScrollState.lenisStopped, "Expected Lenis to be stopped while menu is open");
    assert(
      menuScrollState.scrollHeight > menuScrollState.clientHeight,
      `Expected menu panel to overflow at 560px height: ${JSON.stringify(menuScrollState)}`
    );
    assert(
      menuScrollState.panelScrollTop > 50,
      `Expected wheel/touchpad to scroll menu panel natively: ${JSON.stringify(menuScrollState)}`
    );
    assert(
      menuScrollState.windowScrollY === beforeMenuY,
      `Background window scrolled while menu open: ${JSON.stringify(menuScrollState)}`
    );

    await menuPage.getByRole("button", { name: "Close navigation menu" }).click();
    await menuPage.waitForTimeout(600);
    await menuPage.mouse.wheel(0, 320);
    await menuPage.waitForTimeout(500);
    const unlockedY = await menuPage.evaluate(() => window.scrollY);
    assert(
      unlockedY > beforeMenuY,
      `Expected Lenis page scroll to resume after closing menu, got ${unlockedY}`
    );
    await menuPage.close();

    await context.close();

    // 4. Mobile 390px floating pill & pagination overflow check
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    await mobileCtx.addInitScript(() => {
      try {
        window.sessionStorage.setItem("xrinema-preloader-seen", "1");
      } catch {}
    });
    const mPage = await mobileCtx.newPage();
    mPage.on("pageerror", (e) => errors.push(`[390] ${e.message}`));
    mPage.on("console", (m) => {
      if (m.type() === "error") errors.push(`[390] ${m.text()}`);
    });

    await mPage.goto(`${BASE_URL}/person/3896?name=Liam%20Neeson`, {
      waitUntil: "domcontentloaded",
    });
    await mPage.waitForSelector('[data-testid="editorial-pagination"]', { timeout: 15000 });
    await mPage.evaluate(() => window.scrollTo(0, 200));
    await mPage.waitForFunction(
      () => {
        const pill = document.querySelector<HTMLElement>('[data-testid="floating-navbar-pill"]');
        return pill ? getComputedStyle(pill).opacity === "1" : false;
      },
      undefined,
      { timeout: 3000 }
    );

    const mobilePillAndOverflow = await mPage.evaluate(() => {
      const pill = document.querySelector<HTMLElement>('[data-testid="floating-navbar-pill"]');
      return {
        pillOpacity: pill ? getComputedStyle(pill).opacity : null,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    assert(mobilePillAndOverflow.pillOpacity === "1", "Expected floating pill visible on 390px scroll");
    assert(mobilePillAndOverflow.scrollWidth <= 390, `Mobile horizontal overflow: ${mobilePillAndOverflow.scrollWidth}`);
    await mPage.screenshot({
      path: path.join(OUT_DIR, "proof-person-390-pill.png"),
      fullPage: false,
    });
    await mobileCtx.close();

    assert(errors.length === 0, `Runtime errors detected: ${JSON.stringify(errors)}`);

    console.log(
      JSON.stringify(
        {
          ok: true,
          topState,
          scrolledState,
          page1Summary,
          page2Summary,
          filmResetSummary,
          castPage1,
          castPage2,
          mobilePillAndOverflow,
          menuScrollState,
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
