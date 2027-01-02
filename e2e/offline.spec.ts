import { expect, test } from "@playwright/test";
import { pickVideo, placeInVideo, sample, showDances, openDance } from "./dancer";

// Every other test keeps this off, so that nothing is answered from a copy.
test.use({ serviceWorkers: "allow" });

test("after one visit, the app opens without a connection, with its dances and the sample", async ({ page, context }) => {
  await page.goto("/");
  // Ready once everything is on the phone.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await pickVideo(page, sample("vertical.webm"));
  await showDances(page);
  await expect(page.getByRole("button", { name: "Dance 1", exact: true })).toBeVisible();

  await context.setOffline(true);
  const missed: string[] = [];
  page.on("requestfailed", (request) => missed.push(request.url()));
  await page.reload();

  await openDance(page, "Dance 1");
  await page.getByRole("button", { name: "Loop", exact: true }).click();
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  await showDances(page);
  await page.getByRole("button", { name: "Guide" }).click();
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
  expect(missed).toEqual([]);
});

test("the phone gets what it needs to open the app from the Home Screen", async ({ page, request }) => {
  await page.goto("/");
  const address = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(address!)).json();

  expect(manifest).toMatchObject({ name: "Andagain", display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
});
