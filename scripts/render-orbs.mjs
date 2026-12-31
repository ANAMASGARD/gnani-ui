// Run with pnpm dev serving the workspace. Capture the actual rendered presets
// so the docs only need a single canvas, even on devices with low GL limits.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1548, height: 1080 },
    reducedMotion: "reduce",
  });
  await page.goto("http://localhost:3000/voice-orb");
  const orb = page.locator(
    ".gnani-orb[data-motion=reduced][data-renderer^=webgl]",
  );
  await orb.waitFor();
  const buttons = await page.locator(".orb-swatches button").all();
  await page.addStyleTag({
    content: `.gnani-orb {width:var(--diameter)!important;border-radius:0!important}`,
  });

  async function capture(size, presets) {
    await page.evaluate((size) => {
      document.body.style.setProperty("--diameter", size + "px");
    }, size);
    await page.waitForFunction(
      (size) => document.querySelector(".gnani-orb canvas").width === size,
      size,
    );
    const images = [];
    for (const button of presets) {
      await button.click();
      await page.waitForFunction(
        (el) => el.ariaPressed === "true",
        await button.elementHandle(),
      );
      // Let the React effect update the renderer before taking the still.
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const png = await orb.screenshot();
      images.push(
        `<img width="${size}" height="${size}" src="data:image/png;base64,${png.toString("base64")}">`,
      );
    }
    return images.join("");
  }

  const strip = await capture(84, buttons);
  const planets = await capture(404, buttons.slice(0, 3));
  const sheet = await browser.newPage({
    viewport: { width: 1548, height: 600 },
  });
  await sheet.setContent(`
    <style>
      body {margin:0}
      div {display:flex;width:fit-content}
      .planets {
        padding:64px 74px;gap:68px;
        background: url("http://localhost:3000/orb-stars.svg"),
          radial-gradient(ellipse at top,#161d2a,#090a0e);
      }
      .planets img {border-radius:50%;box-shadow:0 12px 42px #0009,0 0 64px #bbd9ff19}
    </style>
    <div>${strip}</div>
    <div class="planets">${planets}</div>
  `);
  await sheet
    .locator("div")
    .first()
    .screenshot({ path: "apps/web/public/orb-presets.png" });
  await sheet
    .locator(".planets")
    .screenshot({ path: "docs/planet-orbs.jpg", quality: 94 });
} finally {
  await browser.close();
}
