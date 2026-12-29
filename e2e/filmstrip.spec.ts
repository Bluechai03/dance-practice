import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

const strip = (page: Page) => page.getByRole("slider", { name: "Place in the video" });
const pictures = (page: Page) => page.getByTestId("filmstrip").locator("img");
const scroller = (page: Page) => page.getByTestId("filmstrip");

const isScrollable = (page: Page) =>
  scroller(page).evaluate((element) => element.scrollWidth > element.clientWidth + 1);
const stripWidth = (page: Page) => strip(page).evaluate((element) => element.getBoundingClientRect().width);

// Which moment of the video is at this point across the screen, from 0 to 1 of the visible strip.
const momentAt = async (page: Page, across: number, videoLength: number) => {
  const view = (await scroller(page).boundingBox())!;
  const whole = (await strip(page).boundingBox())!;
  return ((view.x + view.width * across - whole.x) / whole.width) * videoLength;
};

const markerMoment = async (page: Page, videoLength: number) => {
  const marker = (await page.getByTestId("place-marker").boundingBox())!;
  const whole = (await strip(page).boundingBox())!;
  return ((marker.x + marker.width / 2 - whole.x) / whole.width) * videoLength;
};

// The colour in the middle of a picture. one-minute.webm is red for 20 seconds, then green, then blue.
const colourOf = (page: Page, which: "first" | "last") =>
  pictures(page)[which]().evaluate(async (image: HTMLImageElement) => {
    // Reads a copy, because the app may swap this picture for a closer one at any moment, and that
    // stops a decode that has already started.
    const copy = new Image();
    copy.src = image.src;
    await copy.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d")!;
    context.drawImage(copy, 0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    if (Math.max(red, green, blue) < 50) return "black";
    if (red > green && red > blue) return "red";
    return green > blue ? "green" : "blue";
  });

// Two fingers moving apart (or together) around the middle of the strip.
const pinch = async (page: Page, from: number, to: number) => {
  const view = (await scroller(page).boundingBox())!;
  const x = view.x + view.width / 2;
  const y = view.y + view.height / 2;
  const touch = await page.context().newCDPSession(page);
  const fingers = (gap: number) => [
    { x: x - gap / 2, y, id: 0 },
    { x: x + gap / 2, y, id: 1 },
  ];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(from) });
  for (let move = 1; move <= 8; move += 1) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: fingers(from + ((to - from) * move) / 8),
    });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the filmstrip shows the video in order, from its start to its end", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => colourOf(page, "first")).toBe("red");

  await scroller(page).evaluate((element) => element.scrollTo(element.scrollWidth, 0));

  await expect.poll(() => colourOf(page, "last")).toBe("blue");
});

test("the video can be played while the pictures are still being made", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.2);
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);
  expect(await isPlaying(page)).toBe(true);
});

test("a short video fits the screen, and a longer one scrolls sideways", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await expect(strip(page)).toBeVisible();
  expect(await isScrollable(page)).toBe(false);

  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toHaveAttribute("aria-valuemax", "60");
  // The filmstrip takes its full width one frame after it appears.
  await expect.poll(() => isScrollable(page)).toBe(true);
});

test("a marker shows the current place and moves while the video plays", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await expect.poll(() => markerMoment(page, 4)).toBeLessThan(0.1);

  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => markerMoment(page, 4)).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Pause" }).click();

  await expect.poll(async () => Math.abs((await markerMoment(page, 4)) - (await placeInVideo(page)))).toBeLessThan(0.1);
});

test("the filmstrip follows the marker when it plays off the screen", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 50;
  });

  await expect(page.getByTestId("place-marker")).toBeInViewport();
});

test("tapping the filmstrip jumps to that moment, and the video keeps playing", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toBeVisible();
  const view = (await scroller(page).boundingBox())!;
  const moment = await momentAt(page, 0.5, 60);

  await page.touchscreen.tap(view.x + view.width / 2, view.y + view.height / 2);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(moment, 0);
  expect(await isPlaying(page)).toBe(false);

  await page.getByRole("button", { name: "Play" }).click();
  await page.touchscreen.tap(view.x + 5, view.y + view.height / 2);
  await expect.poll(() => placeInVideo(page)).toBeLessThan(moment - 3);
  expect(await isPlaying(page)).toBe(true);
});

test("pinching zooms the filmstrip around the fingers and not the page", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toBeVisible();
  const width = await stripWidth(page);
  const middle = await momentAt(page, 0.5, 60);

  await pinch(page, 60, 180);

  await expect.poll(() => stripWidth(page)).toBeGreaterThan(width * 2);
  expect(Math.abs((await momentAt(page, 0.5, 60)) - middle)).toBeLessThan(0.5);
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
  expect(await placeInVideo(page)).toBeLessThan(0.1);

  await pinch(page, 260, 20);
  await expect.poll(() => isScrollable(page)).toBe(false);
});

test("zooming in brings closer pictures", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  const spacing = async () => {
    const [first, second] = await pictures(page).evaluateAll((images) =>
      images.slice(0, 2).map((image) => image.getBoundingClientRect().x),
    );
    return ((second - first) / (await stripWidth(page))) * 4;
  };
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);
  const before = await spacing();

  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();

  await expect.poll(spacing).toBeLessThan(before);
});

test("the zoom buttons stop at the whole video and at the closest view", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  const closer = page.getByRole("button", { name: "Zoom in" });
  const wider = page.getByRole("button", { name: "Zoom out" });

  for (let tap = 0; tap < 10; tap += 1) await wider.click({ force: true });
  await expect(wider).toHaveAttribute("aria-disabled", "true");
  expect(await isScrollable(page)).toBe(false);

  for (let tap = 0; tap < 10; tap += 1) await closer.click({ force: true });
  await expect(closer).toHaveAttribute("aria-disabled", "true");
  expect(await isScrollable(page)).toBe(true);
});

test("the pictures mirror with the video, and time still runs from left to right", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => colourOf(page, "first")).toBe("red");
  const flips = () => pictures(page).first().evaluate((image) => getComputedStyle(image).scale);
  expect(await flips()).toBe("none");

  await page.getByRole("button", { name: "Mirror" }).click();

  expect(await flips()).toBe("-1 1");
  expect(await colourOf(page, "first")).toBe("red");
});

test("the place can be changed from a keyboard", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await strip(page).focus();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(strip(page)).toHaveAttribute("aria-valuetext", "0:02 of 1:00");
  await page.keyboard.press("ArrowLeft");
  await expect(strip(page)).toHaveAttribute("aria-valuetext", "0:01 of 1:00");

  await page.keyboard.press("End");
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(59);
  await expect(page.getByTestId("place-marker")).toBeInViewport();
  await page.keyboard.press("Home");
  await expect.poll(() => placeInVideo(page)).toBeLessThan(0.1);
});

test("another video gets its own filmstrip", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => colourOf(page, "first")).toBe("red");
  const old = await pictures(page).first().getAttribute("src");

  await pickVideo(page, sample("vertical.webm"));

  await expect(strip(page)).toHaveAttribute("aria-valuemax", "4");
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);
  expect(await pictures(page).first().getAttribute("src")).not.toBe(old);
});

// Remembers which moment of the video every picture was taken at.
const rememberMoments = (page: Page) =>
  page.addInitScript(() => {
    const takenAt = new Map<string, number>();
    const drawn = new WeakMap<HTMLCanvasElement, number>();
    const { drawImage } = CanvasRenderingContext2D.prototype;
    const { toDataURL } = HTMLCanvasElement.prototype;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...how: unknown[]) {
      const [source] = how;
      if (source instanceof HTMLVideoElement) {
        // The moment the browser really shows, when a test says it's behind.
        const shown = (source as { shownMoment?: number }).shownMoment;
        drawn.set(this.canvas, shown ?? source.currentTime);
      }
      return Reflect.apply(drawImage, this, how);
    } as typeof drawImage;
    HTMLCanvasElement.prototype.toDataURL = function (...how) {
      // Numbered, because pictures of one plain colour are all the same.
      const address = `${toDataURL.apply(this, how)}#${takenAt.size}`;
      takenAt.set(address, drawn.get(this)!);
      return address;
    };
    Object.assign(window, { takenAt, drawn });
  });

// For every picture on the filmstrip: how wide it is, and how far its moment is from the one at its middle.
const mismatches = (page: Page, videoLength: number) =>
  pictures(page).evaluateAll((images, videoLength) => {
    const { takenAt } = window as unknown as { takenAt: Map<string, number> };
    return images.map((image) => {
      const strip = image.parentElement!.getBoundingClientRect();
      const { x, width } = image.getBoundingClientRect();
      const middle = ((x + width / 2 - strip.x) / strip.width) * videoLength;
      return takenAt.get((image as HTMLImageElement).src)! - middle;
    });
  }, videoLength);
const worst = async (page: Page, videoLength: number) =>
  Math.max(...(await mismatches(page, videoLength)).map(Math.abs));

for (const [name, length] of [["one-minute.webm", 60], ["vertical.webm", 4]] as const) {
  test(`every picture shows the moment at its middle in ${name}`, async ({ page }) => {
    await rememberMoments(page);
    await page.reload();
    await pickVideo(page, sample(name));
    await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);

    await expect.poll(() => worst(page, length)).toBeLessThan(0.2);
  });
}

test("the picture under the marker shows what the video shows, while playing, paused and zoomed out", async ({
  page,
}) => {
  await rememberMoments(page);
  await page.reload();
  await pickVideo(page, sample("one-minute.webm"));
  const live = page.getByTestId("live-picture");
  // How far the picture is behind the video, in seconds.
  const behind = () =>
    live.evaluate((canvas: HTMLCanvasElement) => {
      const { drawn } = window as unknown as { drawn: WeakMap<HTMLCanvasElement, number> };
      return Math.abs(document.querySelector("video")!.currentTime - (drawn.get(canvas) ?? Infinity));
    });
  const isUnderMarker = async () => {
    const picture = (await live.boundingBox())!;
    const marker = (await page.getByTestId("place-marker").boundingBox())!;
    const line = marker.x + marker.width / 2;
    return line >= picture.x - 1 && line <= picture.x + picture.width + 1;
  };

  const view = (await scroller(page).boundingBox())!;
  await page.touchscreen.tap(view.x + view.width * 0.6, view.y + view.height / 2);
  await expect.poll(behind).toBeLessThan(0.01);
  expect(await isUnderMarker()).toBe(true);

  for (let tap = 0; tap < 4; tap += 1) await page.getByRole("button", { name: "Zoom out" }).click({ force: true });
  await expect.poll(isUnderMarker).toBe(true);

  await page.getByRole("button", { name: "Play" }).click();
  for (let look = 0; look < 5; look += 1) {
    await page.waitForTimeout(150);
    expect(await behind()).toBeLessThan(0.2);
  }
  await page.getByRole("button", { name: "Pause" }).click();
  await expect.poll(behind).toBeLessThan(0.01);
});

for (const [when, late] of [
  ["", 0],
  [", also when a busy phone tells about it late", 200],
] as const) test(`a picture isn't taken while the browser still shows the one before it${when}`, async ({ page }) => {
  await rememberMoments(page);
  await page.addInitScript((late) => {
    let told = false;
    // After a move, the first news is about the old picture. The new one comes 250 milliseconds later.
    const real = HTMLVideoElement.prototype.requestVideoFrameCallback;
    HTMLVideoElement.prototype.requestVideoFrameCallback = function (tell) {
      const video = this as HTMLVideoElement & { shownMoment?: number };
      const before = video.shownMoment ?? 0;
      let first = true;
      const next = (now: number, frame: VideoFrameCallbackMetadata) => {
        const wait = told ? late : 0;
        told = true;
        if (first) {
          first = false;
          setTimeout(() => tell(now, { ...frame, mediaTime: before }), wait);
        }
        setTimeout(() => {
          video.shownMoment = video.currentTime;
          tell(now, { ...frame, mediaTime: video.currentTime });
        }, wait + 250);
      };
      return real.call(this, next);
    };
  }, late);
  await page.reload();
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);

  await expect.poll(() => worst(page, 60), { timeout: 12_000 }).toBeLessThan(0.2);
});

// One finger that goes down this far from the marker, moves sideways, and is lifted by the returned function.
const holdAndDrag = async (page: Page, by: number, fromMarker = 0) => {
  const marker = (await page.getByTestId("place-marker").boundingBox())!;
  const from = { x: marker.x + marker.width / 2 + fromMarker, y: marker.y + marker.height / 2 };
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let move = 1; move <= 10; move += 1) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + (by * move) / 10, y: from.y }],
    });
  }
  return () => touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};
const scrollLeft = (page: Page) => scroller(page).evaluate((element) => element.scrollLeft);

// At first, a second of one-minute.webm is 16 pixels wide.
test("dragging the marker moves the video with the finger, and leaves it there", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toBeVisible();

  // Not exactly on the line, as a finger never is. The marker shouldn't jump to the finger.
  const letGo = await holdAndDrag(page, 160, 15);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(10, 0);
  await expect.poll(() => markerMoment(page, 60)).toBeCloseTo(10, 0);
  await letGo();

  await page.waitForTimeout(200);
  expect(Math.abs((await placeInVideo(page)) - 10)).toBeLessThan(0.3);
  expect(await isPlaying(page)).toBe(false);
  expect(await scrollLeft(page)).toBe(0);
  await expect(strip(page)).toHaveAttribute("aria-valuetext", "0:10 of 1:00");
});

test("dragging the marker pauses a playing video, which plays on from the new place", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);

  const letGo = await holdAndDrag(page, 160);
  await expect.poll(() => isPlaying(page)).toBe(false);
  await letGo();

  await expect.poll(() => isPlaying(page)).toBe(true);
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(10.5);
  expect(await placeInVideo(page)).toBeLessThan(20);
});

test("holding the marker near the side scrolls the filmstrip, up to the end of the video", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.1);
  const view = (await scroller(page).boundingBox())!;
  const marker = (await page.getByTestId("place-marker").boundingBox())!;

  const letGo = await holdAndDrag(page, view.x + view.width - 2 - marker.x);
  await expect.poll(() => placeInVideo(page), { timeout: 10_000 }).toBeGreaterThan(59.9);
  await letGo();

  // It stays at the end instead of starting over.
  await page.waitForTimeout(300);
  expect(await placeInVideo(page)).toBeGreaterThan(59.9);
  expect(await isPlaying(page)).toBe(false);
});

test("dragging away from the marker still scrolls the filmstrip", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => isScrollable(page)).toBe(true);

  await (await holdAndDrag(page, -150, 200))();

  await expect.poll(() => scrollLeft(page)).toBeGreaterThan(80);
  expect(await placeInVideo(page)).toBeLessThan(0.1);
});

test("a second finger stops the marker's drag", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toBeVisible();
  await holdAndDrag(page, 100);
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(5);

  await pinch(page, 60, 120);

  const place = await placeInVideo(page);
  expect(place).toBeLessThan(7.5);
  await page.waitForTimeout(200);
  expect(await placeInVideo(page)).toBe(place);
});

test("with a loop, the marker can be dragged while paused and the loop stays where it is", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("button", { name: "Loop", exact: true }).click();
  const loop = page.getByRole("slider", { name: "Whole loop" });
  const before = (await loop.getAttribute("aria-valuetext"))!;
  const { x, y, width, height } = (await loop.boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(2, 0);
  await expect.poll(() => markerMoment(page, 60)).toBeCloseTo(2, 0);

  await (await holdAndDrag(page, 80))();

  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(6);
  expect(await loop.getAttribute("aria-valuetext")).toBe(before);
});

// The marker has to keep up with the video after every way a drag can finish. An iPhone may not say that the
// finger was lifted, so these leave out what a page is told about it.
for (const [how, lost] of [
  ["after a drag", []],
  ["when the pointer events for lifting the finger never arrive", ["pointerup", "pointercancel", "lostpointercapture"]],
  [
    "when nothing says the finger was lifted",
    ["pointerup", "pointercancel", "lostpointercapture", "touchend", "touchcancel"],
  ],
] as const) {
  test(`the marker follows the playing video ${how}`, async ({ page }) => {
    await page.addInitScript((lost) => {
      for (const event of lost) window.addEventListener(event, (gone) => gone.stopImmediatePropagation(), true);
    }, lost);
    await page.reload();
    await pickVideo(page, sample("one-minute.webm"));
    await expect(strip(page)).toBeVisible();
    await (await holdAndDrag(page, 100))();
    await expect.poll(() => placeInVideo(page)).toBeGreaterThan(5);
    const before = await markerMoment(page, 60);

    await page.getByRole("button", { name: "Play", exact: true }).click();

    await expect.poll(() => markerMoment(page, 60)).toBeGreaterThan(before + 1);
    expect(Math.abs((await markerMoment(page, 60)) - (await placeInVideo(page)))).toBeLessThan(0.3);

    // The next drag works too.
    const letGo = await holdAndDrag(page, 60);
    await expect.poll(() => isPlaying(page)).toBe(false);
    await expect.poll(() => markerMoment(page, 60)).toBeGreaterThan(before + 4);
    await letGo();
  });
}

// Two fingers, always as far apart, sliding to the left.
const slideTwoFingers = async (page: Page, by: number) => {
  const view = (await scroller(page).boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  const fingers = (x: number) => [
    { x: x - 20, y: view.y + 20, id: 0 },
    { x: x + 20, y: view.y + 20, id: 1 },
  ];
  const from = view.x + view.width - 25;
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(from) });
  for (let move = 1; move <= 10; move += 1) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(from - (by * move) / 10) });
    await page.waitForTimeout(16);
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

// How many pixels of the part on the screen have no picture.
const pixelsWithoutPicture = (page: Page) =>
  scroller(page).evaluate((element) => {
    const view = element.getBoundingClientRect();
    const whole = element.querySelector('[role="slider"]')!.getBoundingClientRect();
    const shown = [...element.querySelectorAll("img")].map((image) => image.getBoundingClientRect());
    let missing = 0;
    for (let x = Math.max(view.left, whole.left) + 1; x < Math.min(view.right, whole.right) - 1; x += 1) {
      if (!shown.some(({ left, right }) => left <= x && x <= right)) missing += 1;
    }
    return missing;
  });

for (const [name, zoomButton] of [
  ["in", "Zoom in"],
  ["out", "Zoom out"],
] as const) {
  test(`sliding two fingers while zoomed all the way ${name} leaves no picture out`, async ({ page }) => {
    await pickVideo(page, sample("one-minute.webm"));
    await expect(pictures(page).first()).toBeVisible();
    const zoom = page.getByRole("button", { name: zoomButton });
    while ((await zoom.getAttribute("aria-disabled")) !== "true") await zoom.click();
    await expect.poll(() => pixelsWithoutPicture(page)).toBe(0);

    await slideTwoFingers(page, 270);

    await page.waitForTimeout(300);
    expect(await pixelsWithoutPicture(page)).toBe(0);
    // Zoomed in, it goes along with the fingers, as when zooming.
    const scrolled = await scroller(page).evaluate((element) => element.scrollLeft);
    if (name === "in") expect(Math.abs(scrolled - 270)).toBeLessThan(30);
    else expect(scrolled).toBe(0);
  });
}

test("on a laptop, the filmstrip can be scrolled while the video plays, and follows it again later", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
  await expect(pictures(page).first()).toBeVisible();
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  await scroller(page).hover();
  const scrolled = () => scroller(page).evaluate((element) => element.scrollLeft);

  for (let turn = 0; turn < 4; turn += 1) {
    await page.mouse.wheel(100, 0);
    await page.waitForTimeout(100);
  }

  expect(await scrolled()).toBeGreaterThan(350);
  await expect.poll(scrolled, { timeout: 6_000 }).toBeLessThan(200);
  await page.close();
});
