import { expect, test, type Page } from "@playwright/test";

// Read the values actually delivered to the shader, including smoothing.
function uniform(page: Page, name: string) {
  return page
    .locator(".gnani-orb canvas")
    .evaluate((el: HTMLCanvasElement, name) => {
      const gl = el.getContext("webgl2") ?? el.getContext("webgl");
      if (!gl) throw new Error("Expected a WebGL surface");
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      return gl.getUniform(
        program,
        gl.getUniformLocation(program, name)!,
      ) as number;
    }, name);
}

const swell = (page: Page) => uniform(page, "swell");

async function useSyntheticMic(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const tone = context.createOscillator();
      const gain = context.createGain();
      gain.gain.value = 0.24;
      const destination = context.createMediaStreamDestination();
      tone.connect(gain).connect(destination);
      tone.start();
      Object.assign(window, { testStream: destination.stream });
      return destination.stream;
    };
  });
}

test("local mic drives the shader, then releases on stop and on leaving the preview", async ({
  page,
}) => {
  await useSyntheticMic(page);
  await page.goto("/voice-orb");
  const active = () =>
    page.evaluate(
      () =>
        (window as Window & { testStream?: MediaStream }).testStream?.active,
    );
  await expect(page.locator(".gnani-orb")).toHaveAttribute(
    "data-renderer",
    /^webgl2?$/,
  );
  expect(await active()).toBeUndefined();
  expect(await swell(page)).toBe(0);
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect.poll(() => swell(page)).toBeGreaterThan(0.5);
  await expect.poll(() => uniform(page, "gust")).toBeGreaterThan(0.3);
  await page.getByRole("button", { name: "Jupiter" }).click();
  await expect.poll(() => uniform(page, "planet")).toBe(2);
  expect(await active()).toBe(true);
  expect(await swell(page)).toBeGreaterThan(0.5);
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await page.getByRole("button", { name: "Hide controls" }).click();
  await expect(page.getByRole("group", { name: "Orb palette" })).toBeHidden();
  await page.getByRole("button", { name: "Stop microphone" }).click();
  expect(await active()).toBe(false);
  await page.getByRole("button", { name: "Show controls" }).click();
  await expect(page.getByRole("group", { name: "Orb palette" })).toBeVisible();
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect.poll(() => swell(page)).toBeLessThan(0.05);
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect.poll(active).toBe(true);
  await page.getByRole("tab", { name: "Code" }).click();
  await expect.poll(active).toBe(false);
});

test("a narrow preview keeps the whole planet visible and exports the selected variant", async ({
  page,
}) => {
  await page.setViewportSize({ width: 304, height: 590 });
  await page.goto("/voice-orb");
  const orb = page.locator(".gnani-orb");
  await expect(orb).toHaveAttribute("data-variant", "vesper");
  await expect.poll(() => uniform(page, "planet")).toBe(3);
  await page.getByRole("button", { name: "Use light background" }).click();
  await expect(page.locator(".stage")).toHaveAttribute("data-space", "false");
  const preset = page.getByRole("button", { name: "Uranus" });
  await preset.focus();
  await page.keyboard.press("Enter");
  await expect(preset).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => uniform(page, "planet")).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    304,
  );
  expect(
    await orb.evaluate((el) => {
      const canvas = el.querySelector("canvas")!;
      return (
        el.clientWidth === el.clientHeight &&
        canvas.clientWidth === el.clientWidth &&
        canvas.clientHeight === el.clientHeight
      );
    }),
  ).toBe(true);
  await page.getByRole("tab", { name: "Code" }).click();
  await expect(page.getByRole("tabpanel", { name: "Code" })).toContainText(
    'variant="uranus"',
  );
  await page.getByRole("tab", { name: "Preview" }).click();
  await page.getByRole("button", { name: "Reset preview" }).click();
  await expect(orb).toHaveAttribute("data-variant", "vesper");
  await expect(page.locator(".stage")).toHaveAttribute("data-space", "true");
});

test("the agent measures both captured and played audio, respecting mute", async ({
  page,
}) => {
  await useSyntheticMic(page);
  await page.goto("http://localhost:5173");
  await page.getByRole("button", { name: "Start call" }).click();
  await expect.poll(() => swell(page)).toBeGreaterThan(0.45);
  // Keep the mic muted from here on, so only playback can raise the swell.
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "Mute microphone" }).click();
  await expect.poll(() => swell(page)).toBeLessThan(0.05);
  await page.getByRole("button", { name: "Send recording" }).click();
  await expect(page.getByRole("status")).toHaveText("Speaking…");
  await expect.poll(() => swell(page)).toBeGreaterThan(0.35);
  await page.getByRole("button", { name: "Mute speaker" }).click();
  await expect.poll(() => swell(page), { intervals: [100] }).toBeLessThan(0.1);
  await expect(page.getByRole("status")).toHaveText("Speaking…");
  await page.getByRole("button", { name: "End call" }).click();
});

test("state, colors, pausing and live motion preferences control the same sphere", async ({
  page,
}) => {
  await page.goto("/voice-orb");
  const orb = page.locator(".gnani-orb");
  await expect(orb).toHaveAttribute("data-motion", "active");
  const start = await orb.screenshot();
  await page.getByRole("button", { name: "Speaking", exact: true }).click();
  await expect.poll(() => swell(page)).toBeGreaterThan(0.16);
  expect(await orb.screenshot()).not.toEqual(start);
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect(orb).toHaveAttribute("data-motion", "paused");
  const still = await orb.screenshot();
  expect(await orb.screenshot()).toEqual(still);
  await page.getByRole("button", { name: "Ember" }).click();
  await expect(orb).toHaveAttribute("data-variant", "liquid");
  await expect.poll(() => uniform(page, "planet")).toBe(0);
  expect(await orb.screenshot()).not.toEqual(still);
  await page.getByRole("button", { name: "Resume motion" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(orb).toHaveAttribute("data-motion", "reduced");
  const reduced = await orb.screenshot();
  expect(await orb.screenshot()).toEqual(reduced);
  await page.getByRole("tab", { name: "Code" }).click();
  const code = page.getByRole("tabpanel", { name: "Code" });
  await expect(code).toContainText('status="speaking"');
  await expect(code).toContainText("#ffb445");
});

for (const api of ["webgl", "canvas2d"]) {
  test(`animates through ${api} without WebGPU or WebGL 2`, async ({
    page,
  }) => {
    await page.addInitScript((api) => {
      Object.defineProperty(navigator, "gpu", { value: undefined });
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        name: string,
        options?: unknown,
      ) {
        if (name === "webgl2" || (name === "webgl" && api === "canvas2d"))
          return null;
        return get.call(this, name, options);
      } as typeof get;
    }, api);
    await page.goto("/voice-orb");
    const orb = page.locator(".gnani-orb");
    await expect(orb).toHaveAttribute("data-renderer", api);
    await page.getByRole("button", { name: "Pause motion" }).click();
    await expect(orb).toHaveAttribute("data-motion", "paused");
    const ocean = await orb.screenshot();
    await page.getByRole("button", { name: "Jupiter" }).click();
    await expect
      .poll(async () => ocean.equals(await orb.screenshot()))
      .toBe(false);
    await page.getByRole("button", { name: "Resume motion" }).click();
    const initial = await orb.screenshot();
    await page.getByRole("button", { name: "Thinking", exact: true }).click();
    await expect(orb).toHaveAttribute("data-status", "thinking");
    await expect
      .poll(async () => initial.equals(await orb.screenshot()))
      .toBe(false);
  });
}

test("recovers from WebGL context loss without resetting the demo", async ({
  page,
}) => {
  await page.goto("/voice-orb");
  const orb = page.locator(".gnani-orb");
  await page.getByRole("button", { name: "Jupiter" }).click();
  await page.getByRole("button", { name: "Speaking", exact: true }).click();
  const surface = await orb.locator("canvas").elementHandle();
  const extension = await surface!.evaluateHandle(
    (canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      return gl?.getExtension("WEBGL_lose_context");
    },
  );
  test.skip(
    !(await extension.evaluate((handle) => !!handle)),
    "Context loss cannot be simulated",
  );
  await extension.evaluate((handle) => handle?.loseContext());
  await expect(orb).toHaveAttribute("data-renderer", "canvas2d");
  await expect(orb).toHaveAttribute("data-variant", "jupiter");
  await extension.evaluate((handle) => handle?.restoreContext());
  await expect(orb).toHaveAttribute("data-renderer", /^webgl2?$/);
  await expect(orb).toHaveAttribute("data-status", "speaking");
  await expect.poll(() => uniform(page, "planet")).toBe(2);
  await expect.poll(() => swell(page)).toBeGreaterThan(0.1);
});
