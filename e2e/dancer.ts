// What a dancer does and sees, shared by the browser tests.
import path from "node:path";
import type { Page } from "@playwright/test";

export const sample = (name: string) => path.join(__dirname, "samples", name);

export const showDances = (page: Page) => page.getByRole("button", { name: "Dances" }).click();

export const openDance = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

// From the practice screen, the way to another video is the list of dances.
export const pickVideo = async (page: Page, file: Parameters<Page["setInputFiles"]>[1]) => {
  if (await page.locator("video").isVisible()) await showDances(page);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /video/i }).click();
  await (await chooser).setFiles(file);
};

export const isPlaying = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => !video.paused);

export const placeInVideo = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => video.currentTime);

// Stand-ins for leaving the browser and coming back. Playwright's pages always count as visible, so these say
// otherwise, and stop the screen's frames as a browser does.
export const allowLeaving = (page: Page) =>
  page.addInitScript(() => {
    let away = false;
    let waiting: FrameRequestCallback[] = [];
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      frame((now) => void (away ? waiting.push(callback) : callback(now)));
    Object.defineProperty(document, "visibilityState", { get: () => (away ? "hidden" : "visible") });
    Object.defineProperty(document, "hidden", { get: () => away });
    const setAway = (value: boolean) => {
      away = value;
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
      if (away) return;
      const missed = waiting;
      waiting = [];
      missed.forEach(window.requestAnimationFrame);
    };
    Object.assign(window, { setAway });
  });

const setAway = (page: Page, away: boolean) =>
  page.evaluate((away) => (window as unknown as { setAway: (away: boolean) => void }).setAway(away), away);
export const leave = (page: Page) => setAway(page, true);
export const comeBack = (page: Page) => setAway(page, false);

// What some iPhones do to a video after the browser was in the background: it says it plays, but stands still
// until it's opened again.
export const freezeVideo = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => {
    const { pause, load } = HTMLMediaElement.prototype;
    pause.call(video);
    let paused = true;
    Object.defineProperty(video, "paused", { configurable: true, get: () => paused });
    video.play = async () => void (paused = false);
    video.pause = () => void (paused = true);
    video.load = () => {
      for (const name of ["paused", "play", "pause", "load"]) Reflect.deleteProperty(video, name);
      load.call(video);
    };
  });
