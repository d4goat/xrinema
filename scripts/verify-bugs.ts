import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:4173";
const OUT_DIR = path.resolve(process.cwd(), "redesign-proof");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function waitTransitionIdle(page: import("playwright").Page) {
  await page.waitForFunction(
    () => {
      const curtain = document.getElementById("xrinema-curtain");
      const hidden = !curtain || getComputedStyle(curtain).visibility === "hidden";
      const busy = document.querySelectorAll('[aria-busy="true"]').length === 0;
      return hidden && busy;
    },
    undefined,
    { timeout: 15000 }
  );
  await page.waitForTimeout(300);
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

    // 1. Load Home and verify HoverPreview tracks cursor near row 02 AND row 09 even near/during Canon scroll
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#top-rated a", { timeout: 15000 });
    await page.waitForSelector("#upcoming article", { timeout: 15000 });
    await page.waitForTimeout(500);

    // Scroll into #top-rated (and slightly past into overlap zone where #top-rated pin triggers)
    const canonBounds = await page.evaluate(() => {
      const el = document.getElementById("top-rated")!;
      const r = el.getBoundingClientRect();
      return { docBottom: r.bottom + window.scrollY, vh: window.innerHeight };
    });
    const scrollToBottomCanon = Math.max(0, canonBounds.docBottom - canonBounds.vh + 40);
    await page.evaluate((y) => window.scrollTo(0, y), scrollToBottomCanon);
    await page.waitForTimeout(400);

    // Hover Row 02 first, then move pointer smoothly to Row 09
    const row2 = page.locator("#top-rated a").nth(1);
    const r2Box = await row2.boundingBox();
    if (r2Box) {
      await page.mouse.move(r2Box.x + r2Box.width * 0.45, r2Box.y + r2Box.height * 0.5);
      await page.waitForTimeout(350);
    }

    const row9 = page.locator("#top-rated a").nth(8);
    await row9.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const r9Box = (await row9.boundingBox())!;
    const targetX = r9Box.x + r9Box.width * 0.45;
    const targetY = r9Box.y + r9Box.height * 0.5;
    await page.mouse.move(targetX, targetY);
    await page.waitForTimeout(450);

    const previewStats = await page.evaluate(() => {
      const p = document.querySelector<HTMLElement>('[data-testid="hover-preview"]');
      if (!p) return null;
      const rect = p.getBoundingClientRect();
      const cs = getComputedStyle(p);
      return {
        parentTag: p.parentElement?.tagName,
        rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        opacity: cs.opacity,
      };
    });

    assert(previewStats !== null, "HoverPreview element missing");
    assert(previewStats.parentTag === "BODY", `HoverPreview should portal to BODY, got ${previewStats.parentTag}`);
    assert(previewStats.opacity === "1", `HoverPreview should be visible on row hover, got opacity=${previewStats.opacity}`);
    const dy = Math.abs(previewStats.rect.top + previewStats.rect.height * 0.35 - targetY);
    assert(
      dy < 160,
      `HoverPreview stuck away from cursor! cursorY=${targetY}, previewTop=${previewStats.rect.top}, dy=${dy}`
    );

    await page.screenshot({
      path: path.join(OUT_DIR, "fix-bug1-hover-preview.png"),
      fullPage: false,
    });

    // 2. Navigate via TransitionLink to Movie Detail -> click "Back to index" -> verify horizontal scroll works!
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.locator('#hero a:has-text("View film")').click();
    await page.waitForURL(/\/movie\/\d+\//, { timeout: 10000 });
    await waitTransitionIdle(page);
    await page.waitForSelector("h1", { timeout: 10000 });

    // Click "Back to index" TransitionLink to return to /
    await page.locator('a:has-text("Back to index")').click();
    await page.waitForURL(`${BASE_URL}/`, { timeout: 10000 });
    await waitTransitionIdle(page);
    await page.waitForSelector("#trending article", { timeout: 10000 });

    // Measure horizontal Trending pin & track translation AFTER returning from Movie Detail
    const trendingStartY = await page.evaluate(
      () => document.getElementById("trending")!.getBoundingClientRect().top + window.scrollY
    );
    await page.evaluate((y) => window.scrollTo(0, y + 80), trendingStartY);
    await page.waitForTimeout(400);
    const afterReturnA = await page.evaluate(() => ({
      sectionTop: document.getElementById("trending")!.getBoundingClientRect().top,
      firstCardLeft: document.querySelector("#trending article")!.getBoundingClientRect().left,
    }));

    await page.evaluate((y) => window.scrollTo(0, y + 600), trendingStartY);
    await page.waitForTimeout(450);
    const afterReturnB = await page.evaluate(() => ({
      sectionTop: document.getElementById("trending")!.getBoundingClientRect().top,
      firstCardLeft: document.querySelector("#trending article")!.getBoundingClientRect().left,
    }));

    assert(
      Math.abs(afterReturnA.sectionTop) <= 4 && Math.abs(afterReturnB.sectionTop) <= 4,
      `Trending failed to pin after returning from detail! topA=${afterReturnA.sectionTop}, topB=${afterReturnB.sectionTop}`
    );
    assert(
      afterReturnB.firstCardLeft < afterReturnA.firstCardLeft - 50,
      `Trending horizontal scroll did NOT advance after returning from detail! leftA=${afterReturnA.firstCardLeft}, leftB=${afterReturnB.firstCardLeft}`
    );

    await page.screenshot({
      path: path.join(OUT_DIR, "fix-bug2-return-horizontal.png"),
      fullPage: false,
    });

    // 3. Also verify browser Back (popstate) from Movie Detail preserves horizontal scroll on Home
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await page.locator('#hero a:has-text("View film")').click();
    await page.waitForURL(/\/movie\/\d+\//, { timeout: 10000 });
    await waitTransitionIdle(page);
    await page.goBack();
    await page.waitForURL(`${BASE_URL}/`, { timeout: 10000 });
    await waitTransitionIdle(page);
    const trendingPopY = await page.evaluate(
      () => document.getElementById("trending")!.getBoundingClientRect().top + window.scrollY
    );
    await page.evaluate((y) => window.scrollTo(0, y + 100), trendingPopY);
    await page.waitForTimeout(350);
    const popA = await page.evaluate(() => ({
      top: document.getElementById("trending")!.getBoundingClientRect().top,
      left: document.querySelector("#trending article")!.getBoundingClientRect().left,
    }));
    await page.evaluate((y) => window.scrollTo(0, y + 550), trendingPopY);
    await page.waitForTimeout(350);
    const popB = await page.evaluate(() => ({
      top: document.getElementById("trending")!.getBoundingClientRect().top,
      left: document.querySelector("#trending article")!.getBoundingClientRect().left,
    }));
    assert(
      Math.abs(popA.top) <= 4 && Math.abs(popB.top) <= 4 && popB.left < popA.left - 50,
      `Trending failed after browser goBack(): popA=${JSON.stringify(popA)}, popB=${JSON.stringify(popB)}`
    );

    assert(errors.length === 0, `Unexpected runtime errors: ${JSON.stringify(errors)}`);

    console.log(
      JSON.stringify(
        {
          ok: true,
          previewStats,
          targetCursor: { targetX, targetY },
          afterReturnA,
          afterReturnB,
          popA,
          popB,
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
