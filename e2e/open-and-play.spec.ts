import { expect, test } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

test("a new dancer is told what to do, picks a video and plays it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Use a video saved on your phone. It’s never uploaded.")).toBeVisible();

  await pickVideo(page, sample("vertical.webm"));

  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("one tap on the video or the button plays and pauses", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));

  await page.locator("video").click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});

test("a video that has ended can be played again", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 3.8;
  });

  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(3.9);
  await page.getByRole("button", { name: "Play" }).click();

  await expect.poll(() => placeInVideo(page)).toBeLessThan(2);
  await expect.poll(() => isPlaying(page)).toBe(true);
});

for (const name of ["vertical.webm", "horizontal-no-sound.webm"]) {
  test(`the whole picture of ${name} fits on the screen and plays inside the page`, async ({ page }) => {
    await page.goto("/");
    await pickVideo(page, sample(name));

    const video = page.locator("video");
    await expect(video).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Play" })).toBeInViewport({ ratio: 1 });
    // "contain" shows the full picture; "cover" would cut off hands and feet.
    await expect(video).toHaveCSS("object-fit", "contain");
    await expect(video).toHaveAttribute("playsinline", "");

    await page.getByRole("button", { name: "Play" }).click();
    await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  });
}

test("a file that can't be opened says so, and another one can be picked", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, { name: "broken.mp4", mimeType: "video/mp4", buffer: Buffer.from("not a video") });
  await expect(page.getByText("That video can’t be opened. Try another one.")).toBeVisible();

  await pickVideo(page, sample("vertical.webm"));

  await expect(page.getByText("That video can’t be opened. Try another one.")).toBeHidden();
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("picking another video while one plays starts fresh", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  await pickVideo(page, sample("horizontal-no-sound.webm"));

  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await expect.poll(() => placeInVideo(page)).toBeLessThan(0.1);
  expect(await page.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth)).toBe(320);
});

test("the screen stays on only while the video plays", async ({ page }) => {
  // Headless browsers have no screen to keep on, so this stands in for the phone's own wake lock.
  await page.addInitScript(() => {
    const screen = { on: 0 };
    Object.assign(window, { screenLocks: screen });
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        request: async () => {
          screen.on += 1;
          return { release: async () => void (screen.on -= 1) };
        },
      },
    });
  });
  const locks = () => page.evaluate(() => (window as unknown as { screenLocks: { on: number } }).screenLocks.on);

  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  expect(await locks()).toBe(0);
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(locks).toBe(1);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect.poll(locks).toBe(0);
});

test("picking a file that can't be opened keeps the open video, with its settings", async ({ page }) => {
  const message = page.getByText("That video can’t be opened. Try another one.");
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await page.getByRole("button", { name: "Mirror" }).click();
  await page.getByRole("button", { name: "0.5×" }).click();
  await page.getByRole("button", { name: "Loop", exact: true }).click();
  const place = await page.locator("video").boundingBox();

  await pickVideo(page, { name: "broken.mp4", mimeType: "video/mp4", buffer: Buffer.from("not a video") });

  await expect(message).toBeVisible();
  expect(await page.locator("video").boundingBox()).toEqual(place);
  for (const name of ["Mirror", "0.5×", "Loop"]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  await page.locator("video").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);

  await pickVideo(page, sample("horizontal-no-sound.webm"));
  await expect(message).toBeHidden();
  await expect
    .poll(() => page.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBe(320);
});
