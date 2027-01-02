import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, sample, showDances } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const step = (page: Page, number: number) => page.getByText(`Step ${number} of 6`);
const start = async (page: Page) => {
  await button(page, "Show me how").click();
  await expect(step(page, 1)).toBeVisible();
};

test.describe("on the very first visit", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the guide goes through the practice screen, and each control can be tried", async ({ page }) => {
    await page.goto("/");
    await start(page);

    await expect(page.getByRole("heading", { name: "Play the dance" })).toBeFocused();
    await button(page, "Play").click();
    await expect.poll(() => isPlaying(page)).toBe(true);

    await button(page, "Next").click();
    await expect(page.getByRole("heading", { name: "Slow it down" })).toBeFocused();
    await button(page, "0.5×").click();
    await expect(button(page, "0.5×")).toHaveAttribute("aria-pressed", "true");
    // Left open, it would cover the filmstrip that a later step is about.
    await button(page, "Exact speed").click();

    await button(page, "Next").click();
    await expect(page.getByRole("group", { name: "Exact speed" })).toBeHidden();
    await button(page, "Mirror").click();
    await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");

    await button(page, "Next").click();
    await expect(page.getByRole("slider", { name: "Place in the video" })).toBeVisible();

    await button(page, "Next").click();
    await button(page, "Loop").click();
    await expect(page.getByRole("slider", { name: "Loop end" })).toBeVisible();

    await button(page, "Next").click();
    await button(page, "8-count").click();
    await button(page, "This is 1").click();
    await expect(page.getByTestId("count-number")).toBeVisible();

    // The dancer can go on practising, with everything still set.
    await button(page, "Finish").click();
    await expect(page.getByRole("region", { name: "Guide" })).toBeHidden();
    await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
    await expect(button(page, "0.5×")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("slider", { name: "Loop end" })).toBeVisible();
    await expect(page.getByTestId("count-number")).toBeVisible();

    await showDances(page);
    await expect(button(page, "Choose a video")).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(0);
  });

  test("Back returns to the step before", async ({ page }) => {
    await page.goto("/");
    await start(page);
    await button(page, "Next").click();
    await button(page, "Back").click();
    await expect(step(page, 1)).toBeVisible();
  });

  for (const [way, leave] of [
    ["skipped at the start", (page: Page) => button(page, "Skip the guide").click()],
    ["skipped halfway", async (page: Page) => (await start(page), await button(page, "Skip").click())],
    ["closed halfway", async (page: Page) => (await start(page), await page.reload())],
  ] as const) {
    test(`a guide that was ${way} doesn't come back by itself`, async ({ page }) => {
      await page.goto("/");
      await leave(page);
      await expect(button(page, "Choose a video")).toBeVisible();
      await page.reload();
      await expect(button(page, "Choose a video")).toBeVisible();
      await expect(button(page, "Show me how")).toBeHidden();
    });
  }

  test("without a connection the dancer can go on, and gets the guide next time", async ({ page }) => {
    await page.route("**/sample-dance.mp4", (route) => route.abort());
    await page.goto("/");
    await button(page, "Show me how").click();
    await expect(page.getByText("The sample can’t be opened.")).toBeVisible();
    await expect(button(page, "Choose a video")).toBeVisible();
    await page.reload();
    await expect(button(page, "Show me how")).toBeVisible();
  });

  test("someone with saved dances from before the guide goes straight to them", async ({ page }) => {
    await page.goto("/");
    await button(page, "Skip the guide").click();
    // The first video in a phone's browser goes past the Home Screen suggestion.
    await button(page, "Choose a video").click();
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Not now, choose a video").click();
    await (await chooser).setFiles(sample("vertical.webm"));
    await showDances(page);
    await expect(page.getByRole("listitem")).toHaveText(["Dance 1"]);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your dances" })).toBeVisible();
  });
});

test("the Guide button starts it again, before and after the first dance is saved", async ({ page }) => {
  await page.goto("/");
  await button(page, "Guide").click();
  await expect(step(page, 1)).toBeVisible();
  await button(page, "Skip").click();

  await pickVideo(page, sample("vertical.webm"));
  await showDances(page);
  await expect(page.getByRole("listitem")).toHaveText(["Dance 1"]);
  await expect(button(page, "Guide")).toBeInViewport({ ratio: 1 });
  await button(page, "Guide").click();
  await expect(step(page, 1)).toBeVisible();
  await button(page, "Skip").click();
  await expect(page.getByRole("listitem")).toHaveText(["Dance 1"]);
});

for (const [screen, width, height] of [
  ["a phone", 390, 664],
  ["a small phone", 320, 568],
  ["a phone on its side", 750, 342],
  ["a laptop", 1280, 800],
] as const) {
  test(`on ${screen}, the card stays in place and never covers a control`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(button(page, "Guide")).toBeInViewport({ ratio: 1 });
    await button(page, "Guide").click();
    const card = page.getByRole("region", { name: "Guide" });
    await expect(card).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("filmstrip")).toBeVisible();
    const top = (await card.boundingBox())!.y;
    for (let number = 1; number <= 6; number++) {
      await expect(step(page, number)).toBeVisible();
      const box = (await card.boundingBox())!;
      expect(box.y).toBe(top);
      for (const area of [page.locator(".tools"), page.locator(".dock")]) {
        const other = (await area.boundingBox())!;
        const apart = box.x + box.width <= other.x || box.y + box.height <= other.y;
        expect(apart).toBe(true);
      }
      if (number < 6) await button(page, "Next").click();
    }
  });
}
