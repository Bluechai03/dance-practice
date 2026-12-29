import { expect, test } from "vitest";
import type { Loop } from "./loop";
import { createPlayback, type PlayableVideo } from "./playback";

const FRAME = 16;

type Faults = {
  /** Events that never arrive, as on some phones. */
  lostEvents?: ("play" | "seeking" | "ended")[];
  /** The video stops this many seconds before the length it gives, and doesn't say it ended. */
  stopsEarly?: number;
  /** The browser refuses to play. */
  refuses?: boolean;
};

// A dancer with a phone: a video that keeps its own time, and a screen that looks at it before every frame.
// `video` behaves as the browser's does, except for the faults that are asked for.
const openOnPhone = ({ duration = 60, loop = null as Loop | null, speed = 1, ...faults }: Faults & {
  duration?: number;
  loop?: Loop | null;
  speed?: number;
} = {}) => {
  let now = 0;
  let time = 0;
  let paused = true;
  let frozen = false;
  let opensAgain = true;
  let hidden = false;
  let opening = false;
  let timesOpened = 0;
  const events: (() => void)[] = [];
  const stopsAt = duration - (faults.stopsEarly ?? 0);
  const send = (name: "play" | "seeking" | "ended", handler: () => void) => {
    if (!faults.lostEvents?.includes(name)) events.push(handler);
  };

  const video: PlayableVideo = {
    duration,
    seeking: false,
    playbackRate: 1,
    defaultPlaybackRate: 1,
    get paused() {
      return paused;
    },
    get currentTime() {
      return time;
    },
    set currentTime(to) {
      time = Math.min(to, stopsAt);
      send("seeking", () => playback.moved());
    },
    play: async () => {
      if (faults.refuses) throw new DOMException("Refused", "NotAllowedError");
      if (paused) send("play", () => playback.started());
      paused = false;
    },
    pause: () => void (paused = true),
    load: () => {
      timesOpened += 1;
      paused = true;
      time = 0;
      video.playbackRate = video.defaultPlaybackRate;
      opening = true;
      if (opensAgain) frozen = false;
    },
  };

  const playback = createPlayback(video);
  playback.setSpeed(speed);
  playback.setLoop(loop);
  playback.opened();

  const wait = (seconds: number) => {
    for (const end = now + seconds * 1000; now < end; now += FRAME) {
      events.splice(0).forEach((handle) => handle());
      if (opening) {
        opening = false;
        playback.opened();
      } else if (!paused && !frozen && time < stopsAt) {
        time = Math.min(time + (FRAME / 1000) * video.playbackRate, stopsAt);
        if (time === duration) {
          paused = true;
          send("ended", () => playback.ended(now));
        }
      }
      // A browser in the background draws no frames.
      if (!hidden) playback.look(now);
    }
  };
  wait(0.1);

  return {
    wait,
    tap: () => {
      playback.toggle();
      wait(0.05);
    },
    /** What the button offers. */
    button: () => (playback.isPlaying() ? "Pause" : "Play"),
    place: () => time,
    speed: () => video.playbackRate,
    timesOpened: () => timesOpened,
    goTo: (seconds: number) => {
      video.currentTime = seconds;
      wait(0.05);
    },
    leave: () => {
      hidden = true;
      playback.setAway(true);
    },
    comeBack: () => {
      hidden = false;
      playback.setAway(false);
    },
    /** The browser goes away and stops the video, without telling the page. It's looked at before it moves on. */
    sleep: (seconds: number) => {
      now += seconds * 1000;
      playback.look(now);
    },
    /** The video says it plays but stands still, until it's opened again. */
    freeze: ({ forGood = false } = {}) => {
      frozen = true;
      opensAgain = !forGood;
    },
    playFromElsewhere: () => {
      void video.play();
      wait(0.05);
    },
  };
};

test("one tap plays, the next pauses, and the one after carries on from there", () => {
  const phone = openOnPhone();
  expect(phone.button()).toBe("Play");

  phone.tap();
  phone.wait(2);
  expect(phone.button()).toBe("Pause");
  expect(phone.place()).toBeCloseTo(2, 0);

  phone.tap();
  const paused = phone.place();
  phone.wait(2);
  expect(phone.button()).toBe("Play");
  expect(phone.place()).toBe(paused);

  phone.tap();
  phone.wait(1);
  expect(phone.place()).toBeCloseTo(paused + 1, 0);
});

test("fast taps end on the last thing that was asked for", () => {
  const phone = openOnPhone();
  for (let taps = 0; taps < 5; taps += 1) phone.tap();
  expect(phone.button()).toBe("Pause");
  phone.tap();
  expect(phone.button()).toBe("Play");
});

test("the button says Play when the browser refuses to play", () => {
  const phone = openOnPhone({ refuses: true });
  phone.tap();
  expect(phone.button()).toBe("Play");
});

test("the button follows a video that was started or stopped by something else", () => {
  const phone = openOnPhone({ lostEvents: ["play"] });
  phone.playFromElsewhere();
  expect(phone.button()).toBe("Pause");
  phone.tap();
  expect(phone.button()).toBe("Play");
});

test("leaving the browser pauses the video", () => {
  const phone = openOnPhone();
  phone.tap();
  phone.wait(2);

  phone.leave();
  const left = phone.place();
  phone.wait(30);
  phone.comeBack();
  phone.wait(1);

  expect(phone.button()).toBe("Play");
  expect(phone.place()).toBe(left);
});

test("after coming back, playing and pausing work with one tap each", () => {
  const phone = openOnPhone();
  phone.tap();
  phone.wait(2);
  phone.leave();
  const left = phone.place();
  phone.wait(30);
  phone.comeBack();

  phone.tap();
  phone.wait(1);
  expect(phone.button()).toBe("Pause");
  expect(phone.place()).toBeCloseTo(left + 1, 0);

  phone.tap();
  const paused = phone.place();
  phone.wait(1);
  expect(phone.button()).toBe("Play");
  expect(phone.place()).toBe(paused);
});

test("a video that was paused before leaving stays paused", () => {
  const phone = openOnPhone();
  phone.goTo(10);
  phone.leave();
  phone.wait(5);
  phone.comeBack();
  phone.wait(1);
  expect(phone.button()).toBe("Play");
  expect(phone.place()).toBe(10);
});

test("nothing can start the video while the browser is away", () => {
  const phone = openOnPhone();
  phone.leave();
  phone.playFromElsewhere();
  const place = phone.place();
  phone.wait(5);
  phone.comeBack();
  expect(phone.button()).toBe("Play");
  expect(phone.place()).toBe(place);
});

test("a loop carries on after coming back", () => {
  const phone = openOnPhone({ loop: { start: 2, end: 5 } });
  phone.goTo(2);
  phone.tap();
  phone.wait(1);
  phone.leave();
  phone.wait(30);
  phone.comeBack();
  expect(phone.place()).toBeLessThan(5);

  phone.tap();
  for (let looks = 0; looks < 80; looks += 1) {
    phone.wait(0.1);
    expect(phone.place()).toBeGreaterThanOrEqual(2);
    expect(phone.place()).toBeLessThan(5.1);
  }
});

test("a video that froze while the browser was away plays on after one tap, at the same place and speed", () => {
  const phone = openOnPhone({ speed: 0.5 });
  phone.tap();
  phone.wait(4);
  phone.leave();
  const left = phone.place();
  phone.freeze();
  phone.comeBack();

  phone.tap();
  phone.wait(3);

  expect(phone.button()).toBe("Pause");
  expect(phone.place()).toBeGreaterThan(left + 0.3);
  expect(phone.place()).toBeLessThan(left + 1.5);
  expect(phone.speed()).toBe(0.5);
  phone.tap();
  expect(phone.button()).toBe("Play");
});

test("a frozen video that can't be helped is opened once for each tap on Play, not over and over", () => {
  const phone = openOnPhone();
  phone.freeze({ forGood: true });
  phone.tap();
  phone.wait(20);
  expect(phone.timesOpened()).toBe(1);

  phone.tap();
  expect(phone.button()).toBe("Play");
  phone.tap();
  phone.wait(20);
  expect(phone.timesOpened()).toBe(2);
});

test("a paused or slowed video doesn't count as frozen", () => {
  const phone = openOnPhone({ speed: 0.25 });
  phone.wait(10);
  phone.tap();
  phone.wait(10);
  expect(phone.timesOpened()).toBe(0);
});

test("coming back near the end doesn't count as reaching the end, even if nobody said the browser went away", () => {
  const phone = openOnPhone({ duration: 10 });
  phone.goTo(9.2);
  phone.tap();
  phone.wait(0.2);
  const left = phone.place();

  phone.sleep(60);
  phone.wait(0.1);

  expect(phone.button()).toBe("Pause");
  expect(phone.place()).toBeGreaterThan(left);
});

for (const [how, faults] of [
  ["ends", {}],
  ["stops early without saying so", { stopsEarly: 0.3 }],
] as const) {
  test(`a video that ${how} shows Play, and plays again from the start`, () => {
    const phone = openOnPhone({ duration: 4, ...faults });
    phone.tap();
    phone.wait(5);
    expect(phone.button()).toBe("Play");

    phone.tap();
    phone.wait(1);
    expect(phone.button()).toBe("Pause");
    expect(phone.place()).toBeCloseTo(1, 0);
  });

  test(`a loop at the end of a video that ${how} keeps repeating`, () => {
    const phone = openOnPhone({ duration: 4, loop: { start: 2, end: 4 }, ...faults });
    phone.goTo(2);
    phone.tap();
    phone.wait(10);
    expect(phone.button()).toBe("Pause");
    expect(phone.place()).toBeGreaterThanOrEqual(2);
  });
}

test("playing from after a loop jumps to its start", () => {
  const phone = openOnPhone({ loop: { start: 2, end: 5 } });
  phone.goTo(20);
  phone.tap();
  expect(phone.place()).toBeCloseTo(2, 0);
});
