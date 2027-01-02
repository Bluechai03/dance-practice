import { expect, test, type Page } from "@playwright/test";
import { pickVideo, placeInVideo, sample, showDances, openDance } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const names = (page: Page) => page.getByRole("list").getByRole("listitem").allInnerTexts();
const loopTimes = (page: Page) =>
  Promise.all(
    ["Loop start", "Loop end"].map((name) => page.getByRole("slider", { name }).getAttribute("aria-valuetext")),
  );
const choose = async (page: Page, name: string, file: string) => {
  const chooser = page.waitForEvent("filechooser");
  await button(page, name).click();
  await (await chooser).setFiles(file);
};

// A dance with a loop late in a one minute video, whose video the phone then clears.
const loseVideo = async (page: Page) => {
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("slider", { name: "Place in the video" }).press("End");
  await button(page, "Loop").click();
  await button(page, "Mirror").click();
  await button(page, "0.5×").click();
  const times = await loopTimes(page);
  await showDances(page);
  await expect(page.getByRole("list").locator("img")).toHaveCount(1);

  await page.goto("/?forget-videos");
  await openDance(page, "Dance 1");
  await expect(page.getByRole("heading", { name: "Choose the video again" })).toBeVisible();
  return times;
};

test("picking a cleared video again brings the dance back as it was", async ({ page }) => {
  const times = await loseVideo(page);

  await choose(page, "Choose the video", sample("one-minute.webm"));

  for (const name of ["Mirror", "Loop", "0.5×"]) {
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
  }
  expect(await loopTimes(page)).toEqual(times);
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);

  await page.reload();
  await openDance(page, "Dance 1");
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(50);
  expect(await loopTimes(page)).toEqual(times);
});

test("a video of another length is warned about, and can be used anyway", async ({ page }) => {
  await loseVideo(page);

  await choose(page, "Choose the video", sample("vertical.webm"));
  await expect(page.getByRole("heading", { name: "A different length" })).toBeVisible();
  await expect(page.getByText("“Dance 1” had one of 60 seconds")).toBeVisible();
  // Nothing has changed yet.
  await button(page, "Back").click();
  await openDance(page, "Dance 1");
  await expect(page.getByRole("heading", { name: "Choose the video again" })).toBeVisible();

  await choose(page, "Choose the video", sample("vertical.webm"));
  await choose(page, "Choose another video", sample("horizontal-no-sound.webm"));
  await button(page, "Use this one anyway").click();

  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
  // The loop lay beyond the end of this video, so it moved inside it.
  await expect(page.getByRole("slider", { name: "Loop end" })).toBeVisible();
  await expect.poll(async () => (await loopTimes(page)).join()).not.toContain("0:5");
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);
  await page.reload();
  await openDance(page, "Dance 1");
  await expect(button(page, "Play")).toBeVisible();
});

test("a file that can't be opened leaves the dance waiting for its video", async ({ page }) => {
  await loseVideo(page);

  await choose(page, "Choose the video", ".claude/skills/verify-dance-practice/samples/not-a-video.mp4");

  await expect(page.getByRole("alert").filter({ hasText: "That video can’t be opened." })).toBeVisible();
  await choose(page, "Choose the video", sample("one-minute.webm"));
  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
});
