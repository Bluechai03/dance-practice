import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample, showDances } from "./dancer";

const FILE = "**/sample-dance.mp4";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tryIt = (page: Page) => button(page, "Try a sample dance").click();
const videoWidth = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth);

test("a visitor without a video opens the sample dance, and practises with it", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(asked.filter((url) => url.includes("sample-dance"))).toEqual([]);

  await tryIt(page);

  await expect(page.getByTestId("filmstrip").locator("img").first()).toBeVisible();
  expect(await isPlaying(page)).toBe(false);
  expect(await placeInVideo(page)).toBeLessThan(0.1);
  const fromTheWeb = asked.filter((url) => url.startsWith("http"));
  expect(new Set(fromTheWeb.map((url) => new URL(url).origin))).toEqual(new Set([new URL(page.url()).origin]));

  await button(page, "Mirror").click();
  await button(page, "0.5×").click();
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  const now = await page.locator("video").evaluate((video: HTMLVideoElement) => ({
    speed: video.playbackRate,
    scale: getComputedStyle(video).scale,
  }));
  expect(now).toEqual({ speed: 0.5, scale: "-1 1" });
});

test("the sample dance loops", async ({ page }) => {
  await page.goto("/");
  await tryIt(page);
  await expect(page.getByTestId("filmstrip")).toBeVisible();
  await button(page, "Loop").click();
  await expect(page.getByRole("slider", { name: "Loop end" })).toHaveAttribute("aria-valuetext", "0:04.0");

  await button(page, "Play").click();

  await expect.poll(() => placeInVideo(page), { timeout: 8_000 }).toBeGreaterThan(3);
  await expect.poll(() => placeInVideo(page)).toBeLessThan(1);
  expect(await isPlaying(page)).toBe(true);
});

test("the app hears the sample's beat, and a loop covers one of its 8-counts", async ({ page }) => {
  await page.goto("/");
  await tryIt(page);
  await expect(page.getByTestId("filmstrip")).toBeVisible();

  await button(page, "8-count").click();
  await expect(page.getByText("100 beats a minute. Now tap “This is 1” on a 1.")).toBeVisible();
  await button(page, "This is 1").click();
  await button(page, "Done").click();
  await button(page, "Loop").click();

  await expect(page.getByRole("slider", { name: "Loop end" })).toHaveAttribute("aria-valuetext", "0:04.8");
});

test("while the sample is on its way the screen says so, and nothing moves", async ({ page }) => {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(FILE, async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto("/");
  const places = () =>
    page.getByRole("button").evaluateAll((buttons) => buttons.map((element) => element.getBoundingClientRect().y));
  await expect(button(page, "Try a sample dance")).toBeVisible();
  const before = await places();

  await tryIt(page);

  await expect(button(page, "Opening the sample dance…")).toBeVisible();
  expect(await places()).toEqual(before);
  arrive();
  await expect(button(page, "Play")).toBeVisible();
});

test("a sample that can't be loaded says so, and both ways in still work", async ({ page }) => {
  const message = page.getByText("The sample can’t be opened. Try again, or choose a video.");
  await page.route(FILE, (route) => route.abort());
  await page.goto("/");
  await tryIt(page);
  await expect(message).toBeVisible();

  // A page instead of the video, as some hotel networks send.
  await page.unroute(FILE);
  await page.route(FILE, (route) => route.fulfill({ contentType: "text/html", body: "Sign in first" }));
  await tryIt(page);
  await expect(message).toBeVisible();

  await page.unroute(FILE);
  await tryIt(page);
  await expect(button(page, "Play")).toBeVisible();

  await pickVideo(page, sample("vertical.webm"));
  await expect.poll(() => videoWidth(page)).toBe(180);
});

test("a video picked while the sample is on its way is the one that opens", async ({ page }) => {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(FILE, async (route) => {
    await arrived;
    await route.continue().catch(() => {});
  });
  await page.goto("/");
  await tryIt(page);

  await pickVideo(page, sample("vertical.webm"));
  await expect(button(page, "Play")).toBeVisible();
  arrive();

  await page.waitForTimeout(500);
  expect(await videoWidth(page)).toBe(180);
});

test("the sample isn't kept, and the dancer's own video after it is", async ({ page }) => {
  await page.goto("/");
  await tryIt(page);
  await expect.poll(() => videoWidth(page)).toBe(540);
  await button(page, "Mirror").click();

  // There is no list yet, so this leads back to the first screen, and the sample opens fresh.
  await showDances(page);
  await tryIt(page);
  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "false");

  await pickVideo(page, sample("vertical.webm"));
  await expect.poll(() => videoWidth(page)).toBe(180);
  await showDances(page);
  await expect(page.getByRole("heading", { name: "Your dances" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(["Dance 1"]);
  await page.reload();
  await expect(page.getByRole("listitem")).toHaveText(["Dance 1"]);
});

for (const [screen, width, height] of [
  ["a phone", 390, 664],
  ["a small phone", 320, 568],
  ["a phone on its side", 750, 342],
  ["a laptop", 1280, 800],
] as const) {
  test(`on ${screen}, all the choices fit on the first screen, also under a message`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route(FILE, (route) => route.abort());
    await page.goto("/");
    await tryIt(page);
    await expect(page.getByRole("alert").filter({ hasText: "The sample can’t be opened." })).toBeInViewport({ ratio: 1 });
    for (const name of ["Choose a video", "Try a sample dance", "Save one from TikTok or Instagram"]) {
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    }
  });
}
