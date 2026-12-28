// What a dancer does and sees, shared by the browser tests.
import path from "node:path";
import type { Page } from "@playwright/test";

export const sample = (name: string) => path.join(__dirname, "samples", name);

export const pickVideo = async (page: Page, file: Parameters<Page["setInputFiles"]>[1]) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /video/i }).click();
  await (await chooser).setFiles(file);
};

export const isPlaying = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => !video.paused);

export const placeInVideo = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => video.currentTime);
