import { expect, test, type Page } from "@playwright/test";
import { pickVideo, sample, showDances } from "./dancer";

// A dancer who has seen the guide, and not yet the suggestion.
test.use({
  storageState: {
    cookies: [],
    origins: [{ origin: "http://localhost:3000", localStorage: [{ name: "guide-seen", value: "yes" }] }],
  },
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { name: "Add it to your Home Screen" });
const skip = async (page: Page) => {
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Not now, choose a video").click();
  await (await chooser).setFiles(sample("vertical.webm"));
};

test("before the first dance, the Home Screen is suggested, and can be skipped for good", async ({ page }) => {
  await page.goto("/");
  await button(page, "Choose a video").click();

  await expect(heading(page)).toBeFocused();
  await expect(page.getByText("Dances saved here in the browser don’t move to the Home Screen app.")).toBeVisible();
  await expect(page.getByText("A phone can still lose a saved dance, so keep the original video.")).toBeVisible();
  await skip(page);

  await expect(button(page, "Play")).toBeVisible();
  await showDances(page);
  await button(page, "Rename or delete Dance 1").click();
  await button(page, "Delete dance").click();
  await button(page, "Delete").click();
  await pickVideo(page, sample("vertical.webm"));
  await expect(button(page, "Play")).toBeVisible();
});

test("going back from the suggestion adds nothing, and it shows again", async ({ page }) => {
  await page.goto("/");
  await button(page, "Choose a video").click();
  await button(page, "Back").click();

  await expect(page.getByRole("heading", { name: "Run it back" })).toBeVisible();
  await button(page, "Choose a video").click();
  await expect(heading(page)).toBeVisible();
});

test("the suggestion fits the smallest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await button(page, "Choose a video").click();

  await expect(button(page, "Not now, choose a video")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("the app on the Home Screen doesn't suggest it", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));

  await expect(button(page, "Play")).toBeVisible();
});

test("the app asks the browser to keep what it saved", async ({ page }) => {
  await page.addInitScript(() => {
    const asked = window as unknown as { asked: number };
    asked.asked = 0;
    navigator.storage.persist = async () => {
      asked.asked += 1;
      return false;
    };
    Object.defineProperty(navigator, "standalone", { value: true });
  });
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));

  await expect.poll(() => page.evaluate(() => (window as unknown as { asked: number }).asked)).toBeGreaterThan(0);
});
