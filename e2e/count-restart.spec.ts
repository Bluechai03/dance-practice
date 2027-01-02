import { chromium, devices, expect, test, type Page } from "@playwright/test";
import { openDance, pickVideo, sample } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

// Finishing a trace before closing the browser gives pending saves extra time.
test.use({ trace: "off" });

test("setting and removing a count survive a restart", async ({ baseURL }, testInfo) => {
  const launch = () =>
    chromium.launchPersistentContext(testInfo.outputPath("profile"), { ...devices["iPhone 17"], baseURL });
  let browser = await launch();
  const reopen = async () => {
    await browser.close();
    browser = await launch();
    const page = browser.pages()[0];
    await page.goto("/");
    await openDance(page, "Dance 1");
    await expect(button(page, "8-count")).toBeVisible();
    return page;
  };

  try {
    const page = browser.pages()[0];
    await page.addInitScript(() => {
    localStorage.setItem("guide-seen", "yes");
    localStorage.setItem("home-screen-seen", "yes");
  });
    await page.goto("/");
    await pickVideo(page, sample("beat.webm"));
    await button(page, "8-count").tap();
    await expect(button(page, "This is 1")).toBeEnabled();
    await button(page, "This is 1").tap();
    await button(page, "Done").tap();

    const counted = await reopen();
    await expect(counted.getByTestId("count-line").first()).toBeVisible();
    await expect(counted.getByTestId("count-number")).toBeVisible();
    await button(counted, "8-count").tap();
    await button(counted, "Remove").tap();
    await button(counted, "Done").tap();

    const cleared = await reopen();
    await expect(cleared.getByTestId("count-line")).toHaveCount(0);
    await expect(cleared.getByTestId("count-number")).toHaveCount(0);
  } finally {
    await browser.close();
  }
});
