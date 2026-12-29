import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

// Where the picture itself is. The video element can be larger, with empty space around the picture.
const pictureBox = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => {
    const box = video.getBoundingClientRect();
    const scale = Math.min(box.width / video.videoWidth, box.height / video.videoHeight);
    const width = video.videoWidth * scale;
    const height = video.videoHeight * scale;
    return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
  });

// The names of the buttons that lie over the picture, even partly.
const buttonsOverPicture = async (page: Page) => {
  const picture = await pictureBox(page);
  return page.getByRole("button").evaluateAll(
    (buttons, { x, y, width, height }) =>
      buttons
        .filter((element) => {
          const box = element.getBoundingClientRect();
          return box.right > x + 1 && box.left < x + width - 1 && box.bottom > y + 1 && box.top < y + height - 1;
        })
        .map((element) => element.ariaLabel ?? element.textContent),
    picture,
  );
};

const open = async (page: Page, name: string) => {
  await page.goto("/");
  await pickVideo(page, sample(name));
  await expect(page.getByTestId("filmstrip").locator("img").first()).toBeVisible();
};

const BUTTONS = ["Hide controls", "Change video", "Original", "Mirror", "Loop"];
const SPEEDS = ["1×", "0.75×", "0.5×", "Exact speed"];

for (const [screen, width, height, share] of [
  ["a phone", 390, 664, 0.6],
  ["a small phone", 320, 568, 0.55],
  ["a phone on its side", 750, 342, 0.2],
  ["a laptop", 1280, 800, 0.3],
] as const) {
  test(`on ${screen}, a tall video gets the space and no control covers it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "vertical.webm");
    await button(page, "Loop").click();

    for (const name of [...BUTTONS, ...SPEEDS, "Play", "Zoom in", "Zoom out", "Start later", "End earlier"]) {
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    }
    expect(await buttonsOverPicture(page)).toEqual([]);
    const before = await pictureBox(page);
    expect((before.width * before.height) / (width * height)).toBeGreaterThan(share);

    // The panel for an exact speed takes the filmstrip's place, not the video's.
    await button(page, "Exact speed").click();
    await expect(button(page, "Done")).toBeInViewport({ ratio: 1 });
    expect(await buttonsOverPicture(page)).toEqual([]);
    expect(await pictureBox(page)).toEqual(before);
  });
}

test("a wide video uses the full width of the phone, with the controls under it", async ({ page }) => {
  await open(page, "horizontal-no-sound.webm");
  expect((await pictureBox(page)).width).toBe(390);
  expect(await buttonsOverPicture(page)).toEqual([]);
  await expect(button(page, "Play")).toBeInViewport({ ratio: 1 });
});

test("hiding the controls makes the video bigger, and speed, mirror and loop carry on", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Mirror").click();
  await button(page, "0.5×").click();
  await button(page, "Loop").click();
  const before = await pictureBox(page);

  await button(page, "Hide controls").click();

  await expect(page.getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("slider")).toHaveCount(0);
  expect((await pictureBox(page)).width).toBeGreaterThan(before.width + 40);
  await page.locator("video").click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  const state = await page.locator("video").evaluate((video: HTMLVideoElement) => ({
    speed: video.playbackRate,
    scale: getComputedStyle(video).scale,
  }));
  expect(state).toEqual({ speed: 0.5, scale: "-1 1" });
  // The loop covers the whole of this short video, so it plays on instead of stopping at the end.
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 3.7;
  });
  await expect.poll(() => placeInVideo(page)).toBeLessThan(1);
  expect(await isPlaying(page)).toBe(true);

  await button(page, "Show controls").click();
  await expect(button(page, "Hide controls")).toBeFocused();
  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "0.5×")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Loop")).toHaveAttribute("aria-pressed", "true");
  expect(await pictureBox(page)).toEqual(before);
});

test("Escape brings the controls back", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Hide controls").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "Hide controls")).toBeVisible();
});

test("Original shows the video as it was made, and a second tap brings the settings back", async ({ page }) => {
  await open(page, "one-minute.webm");
  const original = button(page, "Original");
  await expect(original).toHaveAttribute("aria-disabled", "true");
  const now = () =>
    page.locator("video").evaluate((video: HTMLVideoElement) => ({
      speed: video.playbackRate,
      mirrored: getComputedStyle(video).scale === "-1 1",
    }));
  const wholeLoop = page.getByRole("slider", { name: "Whole loop" });

  await button(page, "Mirror").click();
  await button(page, "0.75×").click();
  await button(page, "Loop").click();
  await button(page, "Start later").click();
  const loop = (await wholeLoop.getAttribute("aria-valuetext"))!;

  await original.click();
  await expect(original).toHaveAttribute("aria-pressed", "true");
  expect(await now()).toEqual({ speed: 1, mirrored: false });
  await expect(wholeLoop).toHaveCount(0);

  await original.click();
  expect(await now()).toEqual({ speed: 0.75, mirrored: true });
  await expect(wholeLoop).toHaveAttribute("aria-valuetext", loop);

  // Using a control in the original goes back to the settings, with that change.
  await original.click();
  await button(page, "0.5×").click();
  await expect(original).toHaveAttribute("aria-pressed", "false");
  expect(await now()).toEqual({ speed: 0.5, mirrored: true });
});
