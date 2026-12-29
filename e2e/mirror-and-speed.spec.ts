import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

const playbackSpeed = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => video.playbackRate);

// Whether the picture is drawn flipped left to right.
const isFlipped = (page: Page) =>
  page.locator("video").evaluate((video) => {
    // CSS can flip a picture through either property.
    const { scale, transform } = getComputedStyle(video);
    const across = scale === "none" ? 1 : Number(scale.split(" ")[0]);
    return across * new DOMMatrix(transform).a < 0;
  });

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const openExact = (page: Page) => button(page, "Exact speed").click();
const currentSpeed = (page: Page) => page.getByRole("status", { name: "Current speed" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
});

test("one tap mirrors the video, and another puts it back", async ({ page }) => {
  const mirror = page.getByRole("button", { name: "Mirror" });
  expect(await isFlipped(page)).toBe(false);

  await mirror.click();
  await expect(mirror).toHaveAttribute("aria-pressed", "true");
  expect(await isFlipped(page)).toBe(true);

  await mirror.click();
  await expect(mirror).toHaveAttribute("aria-pressed", "false");
  expect(await isFlipped(page)).toBe(false);
});

test("the video slows down in small steps, and the speed is always shown", async ({ page }) => {
  await openExact(page);
  const speed = currentSpeed(page);
  await expect(speed).toHaveText("1×");

  await page.getByRole("button", { name: "Slower" }).click();
  await expect(speed).toHaveText("0.95×");
  expect(await playbackSpeed(page)).toBe(0.95);

  await page.getByRole("button", { name: "Slower" }).click();
  await page.getByRole("button", { name: "Slower" }).click();
  await page.getByRole("button", { name: "Faster" }).click();
  await expect(speed).toHaveText("0.9×");
  expect(await playbackSpeed(page)).toBe(0.9);
});

test("the speed stops at a quarter and at full speed", async ({ page }) => {
  await openExact(page);
  const speed = currentSpeed(page);
  await page.getByRole("button", { name: "Faster" }).click({ force: true });
  await expect(speed).toHaveText("1×");

  for (let tap = 0; tap < 20; tap += 1) await page.getByRole("button", { name: "Slower" }).click({ force: true });
  await expect(speed).toHaveText("0.25×");
  expect(await playbackSpeed(page)).toBe(0.25);
});

test("tapping or sliding along the line goes straight to a speed", async ({ page }) => {
  await openExact(page);
  const speed = currentSpeed(page);
  const line = (await page.getByRole("slider", { name: "Slide to change the speed" }).boundingBox())!;
  const middle = line.y + line.height / 2;

  await page.touchscreen.tap(line.x + line.width / 2, middle);
  await expect(speed).toHaveText(/^0\.6/);

  await page.mouse.move(line.x + line.width / 2, middle);
  await page.mouse.down();
  await page.mouse.move(line.x + 2, middle, { steps: 5 });
  await page.mouse.up();
  await expect(speed).toHaveText("0.25×");
  expect(await playbackSpeed(page)).toBe(0.25);
});

test("the usual speeds are one tap away, and the one in use is marked", async ({ page }) => {
  await expect(button(page, "1×")).toHaveAttribute("aria-pressed", "true");

  for (const speed of [0.5, 0.75, 1]) {
    await button(page, `${speed}×`).click();
    await expect(button(page, `${speed}×`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("group", { name: "Speed", exact: true }).locator("[aria-pressed=true]")).toHaveCount(1);
    expect(await playbackSpeed(page)).toBe(speed);
  }
});

test("an exact speed stays readable after its panel is closed, and one tap goes back to full speed", async ({ page }) => {
  await openExact(page);
  for (let tap = 0; tap < 6; tap += 1) await button(page, "Slower").click();
  await button(page, "Done").click();

  await expect(currentSpeed(page)).toBeHidden();
  await expect(button(page, "Exact speed, 0.7×")).toBeFocused();
  expect(await playbackSpeed(page)).toBe(0.7);

  await button(page, "1×").click();
  expect(await playbackSpeed(page)).toBe(1);
  await expect(button(page, "Exact speed")).toBeVisible();
});

test("the music keeps its pitch when slowed", async ({ page }) => {
  await button(page, "0.75×").click();
  // How it sounds is judged on a real iPhone. This checks that the browser is asked to keep the pitch.
  expect(await page.locator("video").evaluate((video: HTMLVideoElement) => video.preservesPitch)).toBe(true);
});

test("changing speed or mirror while it plays doesn't stop the video or lose the place", async ({ page }) => {
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 1.5;
  });
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(1.6);

  await button(page, "0.75×").click();
  await page.getByRole("button", { name: "Mirror" }).click();

  expect(await isPlaying(page)).toBe(true);
  expect(await placeInVideo(page)).toBeGreaterThan(1.6);
  expect(await placeInVideo(page)).toBeLessThan(3.5);
  expect(await playbackSpeed(page)).toBe(0.75);
});

test("the speed and mirror stay when the video is paused and played again", async ({ page }) => {
  await page.getByRole("button", { name: "Mirror" }).click();
  await button(page, "0.75×").click();
  await page.getByRole("button", { name: "Play" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Play" }).click();

  expect(await playbackSpeed(page)).toBe(0.75);
  expect(await isFlipped(page)).toBe(true);
});

test("another video starts at full speed and not mirrored", async ({ page }) => {
  await page.getByRole("button", { name: "Mirror" }).click();
  await button(page, "0.75×").click();

  await pickVideo(page, sample("horizontal-no-sound.webm"));

  await expect(button(page, "1×")).toHaveAttribute("aria-pressed", "true");
  expect(await playbackSpeed(page)).toBe(1);
  expect(await isFlipped(page)).toBe(false);
});
