import { expect, test } from "@playwright/test";
import { pickVideo, placeInVideo, sample } from "./dancer";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Save one from TikTok or Instagram" }).click();
});

test("the guide shows the steps for the app the dancer picks", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Save the dance first" })).toBeFocused();
  await expect(page.getByText("On the video, tap Share")).toBeVisible();
  await expect(page.getByText("On the reel, tap Share")).toBeHidden();

  await page.getByRole("button", { name: "Instagram" }).click();

  await expect(page.getByText("On the reel, tap Share")).toBeVisible();
  await expect(page.getByText("On the video, tap Share")).toBeHidden();
});

test("switching apps doesn't move the button below", async ({ page }) => {
  const choose = page.getByRole("button", { name: "Choose a video" });
  const before = await choose.boundingBox();
  await page.getByRole("button", { name: "Instagram" }).click();
  await expect(page.getByText("On the reel, tap Share")).toBeVisible();
  expect(await choose.boundingBox()).toEqual(before);
});

test("a video picked from the guide opens and plays", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("a file that can't be opened from the guide says so on the first screen", async ({ page }) => {
  await pickVideo(page, { name: "broken.mp4", mimeType: "video/mp4", buffer: Buffer.from("not a video") });
  await expect(page.getByText("That video can’t be opened. Try another one.")).toBeVisible();
});

test("Back returns to the first screen", async ({ page }) => {
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "Learn a dance, one move at a time" })).toBeVisible();
});

test("with the phone on its side, everything in the guide fits on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 750, height: 342 });
  for (const name of ["Back", "TikTok", "Instagram", "Choose a video"]) {
    await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  }
});
