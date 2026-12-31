import { expect, test } from "@playwright/test";

test("scripted preview works without a microphone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start call" }).click();
  await expect(page.getByRole("button", { name: "End call" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Hi, I’m Mira");
  const mute = page.getByRole("button", { name: "Mute microphone" });
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "End call" }).click();
  await expect(page.getByRole("status")).toContainText("Ready to talk");
  await page.getByRole("button", { name: "Reset preview" }).click();
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect(
    page.getByRole("heading", { name: "On this page" }),
  ).toBeVisible();
});

test("customization, source code and consumer commands stay in sync", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByLabel("Agent name").fill("Priya");
  await page.getByRole("button", { name: "Jupiter" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Priya", { exact: true })).toBeVisible();
  await expect(page.locator(".gnani-orb")).toHaveAttribute(
    "data-variant",
    "jupiter",
  );
  await page.getByRole("tab", { name: "Code" }).click();
  await expect(page.getByRole("tabpanel", { name: "Code" })).toContainText(
    'name={"Priya"}',
  );
  await expect(page.getByRole("tabpanel", { name: "Code" })).toContainText(
    'variant="jupiter"',
  );
  for (const [manager, cmd] of Object.entries({
    pnpm: "pnpm add ",
    npm: "npm install ",
    bun: "bun add ",
    yarn: "yarn add ",
    deno: "deno add npm:",
  })) {
    await page.getByRole("tab", { name: manager, exact: true }).click();
    await expect(
      page.getByRole("tabpanel", { name: manager, exact: true }),
    ).toContainText(cmd + "gnani-ui");
  }
});

test("mobile navigation, search, reduced motion and theme", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await expect(page.locator(".gnani-orb")).toHaveAttribute(
    "data-motion",
    "reduced",
  );
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Voice Orb" }).click();
  await expect(
    page.getByRole("heading", { name: "Voice Orb", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search by title").fill("micro");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "useMicrophone" })
    .click();
  await expect(
    page.getByRole("heading", { name: "useMicrophone", exact: true }),
  ).toBeVisible();
});

test("embed and shadcn sources are served", async ({ page, request }) => {
  await page.goto("/embed");
  await expect(page.getByRole("button", { name: "Start call" })).toBeVisible();
  await expect(page.locator("header")).toHaveCount(0);
  for (const item of ["voice-agent", "use-voice-agent", "voice-orb"]) {
    const response = await request.get("/r/" + item + ".json");
    expect(response.ok()).toBe(true);
    const { files } = await response.json();
    expect(files[0].content).toContain("use client");
    expect(files[0].content).not.toContain("gnani-ai");
    if (item !== "use-voice-agent") {
      expect(files).toContainEqual(
        expect.objectContaining({ target: "@ui/orb-renderer.ts" }),
      );
      expect(files).toContainEqual(
        expect.objectContaining({ target: "@ui/orb-weather.ts" }),
      );
      expect(
        files.map((file: { content: string }) => file.content).join(""),
      ).not.toMatch(/from "\.\/orb.*\.js"/);
    }
  }
});

test("Vite consumer recovers after denied microphone access, records, plays back and releases tracks", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    let first = true;
    navigator.mediaDevices.getUserMedia = async (options) => {
      if (first) {
        first = false;
        throw new DOMException("Permission denied", "NotAllowedError");
      }
      const stream = await original(options);
      Object.assign(window, { testMic: stream });
      return stream;
    };
  });
  await page.goto("http://localhost:5173");
  await page.getByRole("button", { name: "Start call" }).click();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Permission denied");
  await page.getByRole("button", { name: "Retry" }).click();
  const send = page.getByRole("button", { name: "Send recording" });
  await expect(send).toBeVisible();
  await page.getByRole("button", { name: "Mute microphone" }).click();
  await expect(page.getByRole("status")).toHaveText("Microphone muted");
  await page.getByRole("button", { name: "Mute microphone" }).click();
  // Give the browser's synthetic microphone enough time for a playable clip.
  await page.waitForTimeout(900);
  await send.click();
  await expect(page.getByRole("status")).toHaveText("Speaking…");
  await expect(send).toBeVisible();
  await page.getByRole("button", { name: "End call" }).click();
  await expect(page.getByRole("status")).toHaveText("Ready to talk");
  expect(
    await page.evaluate(
      () => (window as Window & { testMic?: MediaStream }).testMic?.active,
    ),
  ).toBe(false);
});

test("ending while permission is pending releases a late microphone grant", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await getUserMedia(constraints);
      await new Promise<void>((resolve) =>
        Object.assign(window, { releasePrompt: resolve, testMic: stream }),
      );
      return stream;
    };
  });
  await page.goto("http://localhost:5173");
  await page.getByRole("button", { name: "Start call" }).click();
  await expect(page.getByRole("status")).toHaveText("Connecting…");
  await page.waitForFunction(() => "releasePrompt" in window);
  await page.getByRole("button", { name: "End call" }).click();
  await page.evaluate(() =>
    (window as Window & { releasePrompt?: () => void }).releasePrompt?.(),
  );
  await page.waitForFunction(
    () =>
      (window as Window & { testMic?: MediaStream }).testMic?.active === false,
  );
  await expect(page.getByRole("status")).toHaveText("Ready to talk");
});

test("fullscreen fallback works when the browser denies native fullscreen", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = async () => {
      throw new Error("Fullscreen unavailable");
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect(page.getByRole("button", { name: "Start call" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Exit full screen" }),
  ).toBeHidden();
});
