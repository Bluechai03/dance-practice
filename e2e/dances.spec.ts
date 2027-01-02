import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { allowLeaving, isPlaying, leave, openDance, pickVideo, placeInVideo, sample, showDances } from "./dancer";

test("a new dance is saved by itself and is there after the app was closed", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  // Copying the video takes a moment. Until then, the list says that it's being saved.
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);

  await page.reload();

  await expect(page.getByRole("heading", { name: "Your dances" })).toBeVisible();
  await openDance(page, "Dance 1");
  await expect
    .poll(() => page.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBe(180);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const list = (page: Page) => page.getByRole("list");
const names = (page: Page) => list(page).getByRole("listitem").allInnerTexts();
const broken = { name: "broken.mp4", mimeType: "video/mp4", buffer: Buffer.from("not a video") };

test("the list shows a picture and a name for each dance, and the one used last first", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await pickVideo(page, sample("horizontal-no-sound.webm"));
  await showDances(page);

  await expect.poll(() => names(page)).toEqual(["Dance 2", "Dance 1"]);
  await expect(list(page).locator("img")).toHaveCount(2);
  for (const picture of await list(page).locator("img").all()) {
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }

  await openDance(page, "Dance 1");
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 1", "Dance 2"]);
  await page.reload();
  await expect.poll(() => names(page)).toEqual(["Dance 1", "Dance 2"]);
});

test("a dance comes back with its own loop, speed and mirror setting, and starts at its loop", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("slider", { name: "Place in the video" }).press("End");
  await button(page, "Loop").click();
  await button(page, "Mirror").click();
  await button(page, "0.5×").click();
  const start = await page.getByRole("slider", { name: "Loop start" }).getAttribute("aria-valuetext");

  // Another dance starts fresh, and doesn't change the first one.
  await pickVideo(page, sample("vertical.webm"));
  for (const name of ["Mirror", "Loop", "0.5×"]) {
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "false");
  }
  await showDances(page);
  await page.reload();
  await openDance(page, "Dance 1");

  for (const name of ["Mirror", "Loop", "0.5×"]) {
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.getByRole("slider", { name: "Loop start" })).toHaveAttribute("aria-valuetext", start!);
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(50);
  await button(page, "Play").click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  expect(await page.locator("video").evaluate((video: HTMLVideoElement) => video.playbackRate)).toBe(0.5);
});

test("a loop that was turned off comes back when it's turned on", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
  await button(page, "Loop").click();
  await button(page, "End later").click();
  const end = await page.getByRole("slider", { name: "Loop end" }).getAttribute("aria-valuetext");
  await button(page, "Loop").click();
  await showDances(page);

  await openDance(page, "Dance 1");
  await expect(button(page, "Loop")).toHaveAttribute("aria-pressed", "false");
  await button(page, "Loop").click();

  await expect(page.getByRole("slider", { name: "Loop end" })).toHaveAttribute("aria-valuetext", end!);
});

test("a setting is kept when the app is put away right after", async ({ page }) => {
  await allowLeaving(page);
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await expect(button(page, "Play")).toBeVisible();
  // A phone stops an app's timers in the background, so nothing that waits may be needed.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await button(page, "Mirror").click();
  await leave(page);

  const later = await page.context().newPage();
  await expect(async () => {
    await later.goto("/");
    await openDance(later, "Dance 1");
    await expect(button(later, "Mirror")).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass();
});

test("a dance can be renamed, and an empty name changes nothing", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await showDances(page);

  await button(page, "Rename or delete Dance 1").click();
  await page.getByRole("textbox", { name: "Name this dance" }).fill("  Saturday routine ");
  await button(page, "Save name").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(() => names(page)).toEqual(["Saturday routine"]);

  await button(page, "Rename or delete Saturday routine").click();
  await page.getByRole("textbox", { name: "Name this dance" }).fill(" ");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await expect.poll(() => names(page)).toEqual(["Saturday routine"]);
});

test("deleting a dance asks first, and frees the space its video used", async ({ playwright, baseURL }, testInfo) => {
  // The usual test browser keeps videos in memory, and doesn't count them as space used.
  const browser = await playwright.chromium.launchPersistentContext(testInfo.outputPath("browser"), { baseURL });
  const page = await browser.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("guide-seen", "yes");
    localStorage.setItem("home-screen-seen", "yes");
  });
  const used = () => page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
  await page.goto("/");
  // Random bytes after the end of the video are ignored when it plays, and make it big enough to see it go.
  const big = Buffer.concat([readFileSync(sample("vertical.webm")), randomBytes(20_000_000)]);
  await pickVideo(page, { name: "big.webm", mimeType: "video/webm", buffer: big });
  await showDances(page);
  await expect.poll(used).toBeGreaterThan(20_000_000);

  await button(page, "Rename or delete Dance 1").click();
  await button(page, "Delete dance").click();
  await expect(page.getByRole("dialog", { name: "Delete “Dance 1”?" })).toBeVisible();
  await button(page, "Keep it").click();
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);

  await button(page, "Rename or delete Dance 1").click();
  await button(page, "Delete dance").click();
  await button(page, "Delete").click();

  // Without dances, the app is as it was for a new dancer.
  await expect(page.getByRole("heading", { name: "Run it back" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Run it back" })).toBeVisible();
  await expect.poll(used).toBeLessThan(1_000_000);
  await browser.close();
});

test("without room for the video, the dancer is told and can practise with it now", async ({ page }) => {
  await page.goto("/");
  const browser = await page.context().newCDPSession(page);
  await browser.send("Storage.overrideQuotaForOrigin", { origin: new URL(page.url()).origin, quotaSize: 1000 });

  await pickVideo(page, sample("vertical.webm"));

  await expect(page.getByRole("alert").filter({ hasText: "There’s no room on this phone to save this dance." })).toBeVisible();
  await button(page, "Mirror").click();
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  // It can be opened again for as long as the app is, with its settings.
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["New dance\nNot saved"]);
  await page.getByRole("button", { name: /New dance/ }).click();
  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
});

test("a browser without storage still opens a video, and says it can't be saved", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
  await page.goto("/");

  await pickVideo(page, sample("vertical.webm"));

  await expect(page.getByText("Your saved dances can’t be shown.")).toBeHidden();
  await expect(page.getByText("This dance can’t be saved here. You can still practise it now.")).toBeVisible();
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("a file that can't be opened isn't saved, and the other dances stay", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await pickVideo(page, broken);

  await expect(page.getByText("That video can’t be opened. Try another one.")).toBeVisible();
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);

  await openDance(page, "Dance 1");
  await expect(page.getByText("That video can’t be opened. Try another one.")).toBeHidden();
  await expect(button(page, "Play")).toBeVisible();
});

test("the list says in plain words that videos stay on the phone", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await showDances(page);

  await expect(page.getByText("Your videos stay on this phone, never uploaded. Keep the originals too.")).toBeVisible();
});

test("the list fits the smallest phone, a phone on its side and a laptop", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await pickVideo(page, sample("horizontal-no-sound.webm"));
  await showDances(page);

  for (const [width, height] of [[320, 568], [844, 390], [1440, 800]]) {
    await page.setViewportSize({ width, height });
    await expect(button(page, "Dance 2")).toBeInViewport();
    await expect(button(page, "Dance 1")).toBeInViewport();
    await expect(button(page, "Choose a video")).toBeInViewport({ ratio: 1 });
    await expect(button(page, "Save one from TikTok or Instagram")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("a dancer who left before a dance turned out not to fit is still told", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
  await showDances(page);
  // Saving fails only once the dancer is back on the list, as with a large video on a full phone.
  await page.evaluate(() => {
    const open = indexedDB.open.bind(indexedDB);
    const letGo = new Promise<void>((resolve) => Object.assign(window, { letGo: resolve }));
    indexedDB.open = () => {
      const request = {} as IDBOpenDBRequest;
      void letGo.then(() => {
        Object.defineProperty(request, "error", { value: new DOMException("full", "QuotaExceededError") });
        request.onerror?.(new Event("error"));
      });
      indexedDB.open = open;
      return request;
    };
  });
  await pickVideo(page, sample("vertical.webm"));
  await expect(button(page, "Mirror")).toBeVisible();
  await expect(button(page, "Loop")).toHaveAttribute("aria-disabled", "false");
  await showDances(page);
  await page.evaluate(() => (window as unknown as { letGo: () => void }).letGo());

  await expect(page.getByText("That dance wasn’t saved. Open it to try again.")).toBeVisible();
  await expect.poll(() => names(page)).toEqual(["New dance\nNot saved", "Dance 1"]);

  await page.getByRole("button", { name: /New dance/ }).click();
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 2", "Dance 1"]);
});

test("a dance still opens when the phone has no room left for anything", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await button(page, "Mirror").click();
  await showDances(page);
  await expect(list(page).locator("img")).toHaveCount(1);
  const browser = await page.context().newCDPSession(page);
  await browser.send("Storage.overrideQuotaForOrigin", { origin: new URL(page.url()).origin, quotaSize: 1000 });

  await openDance(page, "Dance 1");

  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("a dance is saved on a phone that refuses to store files", async ({ page }) => {
  await page.addInitScript(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (value, key) {
      if (value instanceof Blob) throw new DOMException("BlobURLs are not yet supported", "DataCloneError");
      return put.call(this, value, key);
    };
  });
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await button(page, "Mirror").click();
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);

  await page.reload();
  await openDance(page, "Dance 1");

  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("a dance is saved when its video can't be read into memory", async ({ page }) => {
  await page.addInitScript(() => {
    Blob.prototype.arrayBuffer = () => Promise.reject(new RangeError("too large"));
  });
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["Dance 1"]);

  await page.reload();
  await openDance(page, "Dance 1");

  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
});

test("when nothing of a video can be stored, the reason shows and no empty dance stays behind", async ({ page }) => {
  await page.addInitScript(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === "videos") throw new DOMException("refused", "DataCloneError");
      return put.call(this, value, key);
    };
  });
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));

  await expect(page.getByText("This dance can’t be saved here. You can still practise it now. (DataCloneError)")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Run it back" })).toBeVisible();
});

test("while the phone's storage gives no answer, the dance is in the list and opens as it was left", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (value, key) {
      return this.name === "videos" ? ({} as IDBRequest<IDBValidKey>) : put.call(this, value, key);
    };
  });
  await page.goto("/");
  await pickVideo(page, sample("vertical.webm"));
  await button(page, "Mirror").click();
  await showDances(page);
  await expect.poll(() => names(page)).toEqual(["New dance\nSaving…"]);

  await page.getByRole("button", { name: /New dance/ }).click();
  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
  await showDances(page);
  await page.clock.fastForward(61_000);

  await expect(page.getByText("That dance wasn’t saved. Open it to try again. (TimeoutError)")).toBeVisible();
  await expect.poll(() => names(page)).toEqual(["New dance\nNot saved"]);
});
