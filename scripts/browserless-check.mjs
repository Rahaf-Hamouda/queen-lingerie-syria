/**
 * Browserless smoke check for the Queen Lingerie presentation.
 *
 * Instead of launching a local Chromium, this connects to a managed
 * Browserless browser over CDP and loads the deck there, so the check runs
 * the same on CI and on any machine without a local browser installed.
 *
 *   npm run browserless:check
 *   npm run browserless:check -- https://queen-lingerie-syria.vercel.app/
 *
 * The token is read from BROWSERLESS_TOKEN (.env.local, git-ignored).
 */
import { chromium } from "playwright-core";

/** Browserless managed browser endpoint (US West). */
const ENDPOINT = "wss://production-sfo.browserless.io";

const token = process.env.BROWSERLESS_TOKEN;
const target = process.argv[2] || "https://www.example.com/";

if (!token) {
  console.error(
    "BROWSERLESS_TOKEN is not set. Copy .env.example to .env.local and paste your Browserless token."
  );
  process.exit(1);
}

async function main() {
  // CDP connection: the token travels as a query parameter, never in the code.
  const browser = await chromium.connectOverCDP(`${ENDPOINT}?token=${token}`);

  try {
    // connectOverCDP reuses the browser's default context.
    const context = browser.contexts()[0];
    const page = await context.newPage();

    // The deck is mobile-first, so inspect it at phone size.
    await page.setViewportSize({ width: 390, height: 844 });

    const response = await page.goto(target, { waitUntil: "domcontentloaded" });

    const title = await page.title();
    const slides = await page.locator(".slide").count();

    console.log(`Browserless answered: ${target}`);
    console.log(`  status: ${response ? response.status() : "no HTTP response"}`);
    console.log(`  title:  ${title || "(empty)"}`);
    console.log(`  slides: ${slides}`);

    if (slides > 0) {
      // Walk the deck the way a visitor does and read the progress bar.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(400);
      const progress = await page.evaluate(() => {
        const fill = document.getElementById("progressFill");
        return fill ? getComputedStyle(fill).transform : null;
      });
      console.log(`  progress after scroll: ${progress || "(no #progressFill)"}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(`Browserless check failed: ${error.message}`);
  process.exit(1);
});