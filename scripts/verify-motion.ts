import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.VERIFY_URL || "http://localhost:4173";
const PROOF_DIR = path.resolve(process.cwd(), "motion-proof");

interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
  fs.mkdirSync(PROOF_DIR, { recursive: true });

  const results: CheckResult[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  const record = (name: string, passed: boolean, detail: string) => {
    results.push({ name, passed, detail });
    const tag = passed ? "PASS" : "FAIL";
    console.log(`[${tag}] ${name}: ${detail}`);
  };

  // 1a. Assert preloader markup exists in raw SSR HTML response
  const rawHtmlRes = await fetch(`${BASE_URL}/`);
  assert(rawHtmlRes.ok, `GET ${BASE_URL}/ failed with status ${rawHtmlRes.status}`);
  const rawHtml = await rawHtmlRes.text();
  const hasPreloaderInHtml =
    rawHtml.includes('id="xrinema-preloader"') && rawHtml.includes("xrinema-preloader__panel");
  assert(hasPreloaderInHtml, "Raw SSR HTML does not include #xrinema-preloader markup");
  record(
    "1a. Raw SSR HTML preloader",
    true,
    `Found #xrinema-preloader in SSR HTML (${rawHtml.length} bytes)`
  );

  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // 1b. Fresh load / and sample at t=300ms, t=1200ms, t=2500ms
    const navStart = Date.now();
    await page.goto(`${BASE_URL}/`, { waitUntil: "commit" });

    const waitUntilElapsed = async (targetMs: number) => {
      const remaining = targetMs - (Date.now() - navStart);
      if (remaining > 0) {
        await page.waitForTimeout(remaining);
      }
    };

    await waitUntilElapsed(300);
    const sample300 = await page.evaluate(() => {
      const pre = document.getElementById("xrinema-preloader");
      const top = pre?.querySelector<HTMLElement>(".xrinema-preloader__panel--top");
      const bottom = pre?.querySelector<HTMLElement>(".xrinema-preloader__panel--bottom");
      if (!pre || !top || !bottom) return null;

      const rect = pre.getBoundingClientRect();
      const topRect = top.getBoundingClientRect();
      const bottomRect = bottom.getBoundingClientRect();
      const style = window.getComputedStyle(pre);
      const topStyle = window.getComputedStyle(top);
      return {
        rect: { width: rect.width, height: rect.height, top: rect.top, left: rect.left },
        topRect: { height: topRect.height, top: topRect.top },
        bottomRect: { height: bottomRect.height, bottom: bottomRect.bottom },
        opacity: Number(style.opacity),
        display: style.display,
        visibility: style.visibility,
        transform: topStyle.transform,
        viewport: { width: window.innerWidth, height: window.innerHeight },
      };
    });

    await page.screenshot({ path: path.join(PROOF_DIR, "01-preloader-300ms.png") });

    assert(sample300 !== null, "#xrinema-preloader missing from DOM at t=300ms");
    assert(
      sample300.display !== "none" &&
        sample300.visibility !== "hidden" &&
        sample300.opacity > 0.85 &&
        sample300.rect.width >= sample300.viewport.width - 2 &&
        sample300.rect.height >= sample300.viewport.height - 2,
      `Preloader did not cover viewport at t=300ms: ${JSON.stringify(sample300)}`
    );
    record(
      "1b. Preloader covers viewport at 300ms",
      true,
      `rect=${sample300.rect.width}x${sample300.rect.height}, opacity=${sample300.opacity}, topTransform=${sample300.transform}`
    );

    await waitUntilElapsed(1200);
    await page.screenshot({ path: path.join(PROOF_DIR, "02-preloader-1200ms.png") });

    await waitUntilElapsed(2500);
    await page.screenshot({ path: path.join(PROOF_DIR, "03-preloader-2500ms.png") });

    // Assert preloader gone/inert within 5s total
    await page.waitForFunction(
      () => {
        const pre = document.getElementById("xrinema-preloader");
        if (!pre) return true;
        const style = window.getComputedStyle(pre);
        return (
          (style.display === "none" || style.visibility === "hidden" || pre.hidden) &&
          document.documentElement.dataset.preloader === "done"
        );
      },
      { timeout: Math.max(500, 5000 - (Date.now() - navStart)) }
    );

    const afterDone = await page.evaluate(() => {
      const pre = document.getElementById("xrinema-preloader");
      const style = pre ? window.getComputedStyle(pre) : null;
      return {
        dataset: document.documentElement.dataset.preloader,
        hidden: pre?.hidden ?? true,
        display: style?.display ?? "none",
        pointerEvents: style?.pointerEvents ?? "none",
        overflow: document.documentElement.style.overflow,
        seenFlag: window.sessionStorage.getItem("xrinema-preloader-seen"),
      };
    });

    assert(afterDone.seenFlag === "1", `Expected sessionStorage flag '1', got ${afterDone.seenFlag}`);
    assert(afterDone.overflow !== "hidden", "Scroll remained locked on html overflow");

    // Verify scrolling actually moves window.scrollY
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(350);
    const scrolledY = await page.evaluate(() => window.scrollY);
    assert(scrolledY > 20, `Scroll did not unlock after preloader; scrollY=${scrolledY}`);
    record(
      "1c. Preloader inert <= 5s & scroll unlocked",
      true,
      `dataset=${afterDone.dataset}, display=${afterDone.display}, scrollY after wheel=${scrolledY}`
    );

    // 2. Reload in same context -> preloader skipped
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    const reloadState = await page.evaluate(() => {
      const pre = document.getElementById("xrinema-preloader");
      const style = pre ? window.getComputedStyle(pre) : null;
      return {
        dataset: document.documentElement.dataset.preloader,
        display: style?.display ?? "none",
        visibility: style?.visibility ?? "hidden",
      };
    });
    await page.screenshot({ path: path.join(PROOF_DIR, "04-reload-skipped.png") });
    assert(
      reloadState.dataset === "skip" && reloadState.display === "none",
      `Preloader was not skipped on reload: ${JSON.stringify(reloadState)}`
    );
    record("2. Reload skips preloader", true, JSON.stringify(reloadState));

    // 3. Click movie card -> cover <= 800ms, URL changed, uncovered <= 2.5s, scrollY === 0
    const firstCard = page.locator('a[href^="/movie/"]').first();
    await firstCard.waitFor({ state: "visible", timeout: 10000 });
    await firstCard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);

    const beforeScrollY = await page.evaluate(() => window.scrollY);
    const initialUrl = page.url();
    const clickStart = Date.now();
    await firstCard.click();

    // Sample until curtain covers viewport (within 800ms)
    let coveredSample: {
      elapsed: number;
      visibility: string;
      width: number;
      height: number;
      clipPath: string;
    } | null = null;

    while (Date.now() - clickStart < 800) {
      const sample = await page.evaluate(() => {
        const curtain = document.getElementById("xrinema-curtain");
        const panel = curtain?.querySelector<HTMLElement>(".xrinema-curtain__panel");
        if (!curtain || !panel) return null;
        const cStyle = window.getComputedStyle(curtain);
        const pStyle = window.getComputedStyle(panel);
        const rect = panel.getBoundingClientRect();
        return {
          visibility: cStyle.visibility,
          opacity: Number(cStyle.opacity),
          width: rect.width,
          height: rect.height,
          clipPath: pStyle.clipPath,
          vw: window.innerWidth,
          vh: window.innerHeight,
        };
      });

      if (
        sample &&
        sample.visibility === "visible" &&
        sample.opacity > 0.9 &&
        sample.width >= sample.vw - 2 &&
        sample.height >= sample.vh - 2 &&
        (sample.clipPath === "inset(0%)" || sample.clipPath === "inset(0% 0% 0% 0%)")
      ) {
        coveredSample = {
          elapsed: Date.now() - clickStart,
          visibility: sample.visibility,
          width: sample.width,
          height: sample.height,
          clipPath: sample.clipPath,
        };
        break;
      }
      await page.waitForTimeout(25);
    }

    assert(coveredSample !== null, "Transition curtain did not cover viewport within 800ms");
    await page.screenshot({ path: path.join(PROOF_DIR, "05-transition-mid.png") });

    // Wait for URL change and overlay uncovered within 2.5s of click
    await page.waitForFunction(
      (prevUrl) => {
        const curtain = document.getElementById("xrinema-curtain");
        if (!curtain) return false;
        const style = window.getComputedStyle(curtain);
        return (
          window.location.href !== prevUrl &&
          style.visibility === "hidden" &&
          style.pointerEvents === "none"
        );
      },
      initialUrl,
      { timeout: Math.max(500, 2500 - (Date.now() - clickStart)) }
    );

    const postTransition = await page.evaluate(() => ({
      url: window.location.href,
      scrollY: window.scrollY,
    }));

    assert(postTransition.url.includes("/movie/"), `Unexpected target URL: ${postTransition.url}`);
    assert(
      postTransition.scrollY === 0,
      `Expected window.scrollY === 0 after transition (was ${beforeScrollY} before click), got ${postTransition.scrollY}`
    );
    record(
      "3. Route transition cover/reveal & scroll reset",
      true,
      `covered in ${coveredSample.elapsed}ms (${coveredSample.clipPath}), navigated ${initialUrl} -> ${postTransition.url} (preScrollY=${beforeScrollY}, postScrollY=${postTransition.scrollY})`
    );

    // 4. page.goBack() -> assert no stuck overlay
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(650);
    const backState = await page.evaluate(() => {
      const curtain = document.getElementById("xrinema-curtain");
      const style = curtain ? window.getComputedStyle(curtain) : null;
      return {
        url: window.location.href,
        visibility: style?.visibility ?? "hidden",
        pointerEvents: style?.pointerEvents ?? "none",
      };
    });
    assert(backState.url === initialUrl, `goBack did not return to ${initialUrl}; got ${backState.url}`);
    assert(
      backState.visibility === "hidden" && backState.pointerEvents === "none",
      `Stuck overlay after goBack: ${JSON.stringify(backState)}`
    );
    record("4. Browser back (popstate) leaves no stuck overlay", true, JSON.stringify(backState));

    // 5. Repeat 3 with rapid double click -> assert only one navigation happens
    const cardsAfterBack = page.locator('a[href^="/movie/"]').first();
    await cardsAfterBack.waitFor({ state: "visible", timeout: 10000 });
    await cardsAfterBack.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);

    let historyPushCount = 0;
    const onFrameNav = () => {
      historyPushCount += 1;
    };
    page.on("framenavigated", onFrameNav);

    // Also count SPA location changes in-page
    await page.evaluate(() => {
      const w = window as unknown as { __navCount?: number; __origPush?: typeof history.pushState };
      w.__navCount = 0;
      if (!w.__origPush) {
        w.__origPush = history.pushState.bind(history);
        history.pushState = function (...args: Parameters<typeof history.pushState>) {
          w.__navCount = (w.__navCount || 0) + 1;
          return w.__origPush!(...args);
        };
      }
    });

    await cardsAfterBack.click();
    await page.waitForTimeout(25);
    await cardsAfterBack.click({ force: true });

    await page.waitForFunction(
      (prevUrl) => {
        const curtain = document.getElementById("xrinema-curtain");
        if (!curtain) return false;
        const style = window.getComputedStyle(curtain);
        return (
          window.location.href !== prevUrl &&
          style.visibility === "hidden" &&
          style.pointerEvents === "none"
        );
      },
      initialUrl,
      { timeout: 3000 }
    );
    await page.waitForTimeout(300);

    page.off("framenavigated", onFrameNav);
    const rapidState = await page.evaluate(() => ({
      url: window.location.href,
      pushCount: (window as unknown as { __navCount?: number }).__navCount ?? -1,
    }));

    assert(
      rapidState.pushCount === 1,
      `Expected exactly 1 navigation on rapid double-click, got pushCount=${rapidState.pushCount}`
    );
    record(
      "5. Rapid double-click triggers single navigation",
      true,
      `pushCount=${rapidState.pushCount}, frameNav=${historyPushCount}, url=${rapidState.url}`
    );

    // 6. ?preloader=force bypasses skip guard in same session
    await page.goto(`${BASE_URL}/?preloader=force`, { waitUntil: "commit" });
    await page.waitForTimeout(250);
    const forcedState = await page.evaluate(() => {
      const pre = document.getElementById("xrinema-preloader");
      const style = pre ? window.getComputedStyle(pre) : null;
      return {
        dataset: document.documentElement.dataset.preloader,
        display: style?.display ?? "none",
        opacity: Number(style?.opacity ?? 0),
      };
    });
    assert(
      forcedState.dataset === "active" && forcedState.display !== "none" && forcedState.opacity > 0.85,
      `?preloader=force did not activate preloader: ${JSON.stringify(forcedState)}`
    );
    await page.waitForFunction(
      () => document.documentElement.dataset.preloader === "done",
      { timeout: 5000 }
    );
    record("6. ?preloader=force bypasses skip guard", true, JSON.stringify(forcedState));

    // 7. Reduced motion check (preloader <= 800ms total, short crossfade transition)
    const reducedContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const reducedPage = await reducedContext.newPage();
    reducedPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    reducedPage.on("pageerror", (err) => pageErrors.push(err.message));

    const reducedStart = Date.now();
    await reducedPage.goto(`${BASE_URL}/`, { waitUntil: "commit" });
    await reducedPage.waitForFunction(
      () => document.documentElement.dataset.preloader === "done",
      { timeout: 1500 }
    );
    const reducedPreMs = Date.now() - reducedStart;
    assert(reducedPreMs <= 1200, `Reduced-motion preloader took too long: ${reducedPreMs}ms`);
    await reducedContext.close();
    record("7. prefers-reduced-motion fast preloader", true, `completed in ${reducedPreMs}ms`);

    assert(
      consoleErrors.length === 0 && pageErrors.length === 0,
      `Console/page errors occurred: console=${JSON.stringify(consoleErrors)}, page=${JSON.stringify(pageErrors)}`
    );
    record("8. Zero console/page errors", true, "0 console errors, 0 page errors");

    await context.close();
  } finally {
    await browser.close();
  }

  console.log("\nALL MOTION VERIFICATION CHECKS PASSED (" + results.length + "/" + results.length + ")");
}

main().catch((err) => {
  console.error("\n[FAIL] Motion verification failed:", err);
  process.exit(1);
});
