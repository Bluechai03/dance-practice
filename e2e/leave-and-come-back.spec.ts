import { expect, test, type Page } from "@playwright/test";
import { allowLeaving, comeBack, freezeVideo, isPlaying, leave, pickVideo, placeInVideo, sample } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const speedOf = (page: Page) => page.locator("video").evaluate((video: HTMLVideoElement) => video.playbackRate);

test.beforeEach(async ({ page }) => {
  await allowLeaving(page);
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
});

test("leaving the browser pauses the video, and Play carries on from there", async ({ page }) => {
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.5);

  await leave(page);
  const left = await placeInVideo(page);
  await page.waitForTimeout(700);
  await comeBack(page);

  await expect(button(page, "Play")).toBeVisible();
  expect(await placeInVideo(page)).toBeCloseTo(left, 1);
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(left + 0.3);
  await button(page, "Pause").click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await expect(button(page, "Play")).toBeVisible();
});

test("a video that froze while the browser was away plays again after one tap, with its settings", async ({ page }) => {
  await button(page, "0.5×").click();
  await button(page, "Loop").click();
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.5);
  await leave(page);
  const left = await placeInVideo(page);
  await freezeVideo(page);
  await comeBack(page);

  await button(page, "Play").click();

  await expect.poll(() => placeInVideo(page), { timeout: 6_000 }).toBeGreaterThan(left + 0.2);
  expect(await placeInVideo(page)).toBeLessThan(left + 1.5);
  expect(await speedOf(page)).toBe(0.5);
  await expect(button(page, "Loop")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Pause").click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await expect(button(page, "Play")).toBeVisible();
});
