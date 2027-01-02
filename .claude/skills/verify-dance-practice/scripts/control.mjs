#!/usr/bin/env node
// Drives the real app in a phone-sized browser. Usage is in ../SKILL.md, or run it with no arguments.
//
// `launch` leaves one background process running. It owns the Next.js server and the browser, and
// takes the other commands over a socket, so the page keeps its state between commands.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

const script = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(script), "../../../..");
const outputDir = path.join(root, ".verify");
const runFile = path.join(outputDir, "run.json");
const TIMEOUT = 10_000;

const usage = `control.mjs <command>
  launch                     build the app, start it and open it at iPhone size
  doctor                     read-only check that this run is worth driving
  open                       load the app from the start
  first-visit                load the app as on the very first visit, with the guide
  pick <button> <file>       tap a button that opens the file picker, and choose a file
  click <button>             tap a button by its exact name
  reopen                     load the app again with its saved dances
  dances                     print the list of dances
  write <text>               replace the text in the open text field
  tap-video                  tap the picture itself
  tap-filmstrip <percent>    tap the filmstrip this far across the part that shows
  slide-speed <speed>        drag the fader in the open "Exact speed" panel to a speed from 0.25 to 1
  layout                     print how much of the screen the picture has, and which buttons lie over it
  filmstrip                  print how the filmstrip looks now
  drag-marker <pixels>       drag the place marker sideways; a minus sign goes left
  drag-loop <part> <pixels>  drag start, end or whole sideways; a minus sign goes left
  loop                       print where the loop starts and ends
  save-video                 save the video that is ready, next to the evidence, and print its place and size
  tap-count <tempo> <from>   tap 1 to 8 in the open tap area, from this second of the video, at beats a minute
  count                      print what the 8-count panel says, the number over the video, and the filmstrip's lines
  leave                      put the browser in the background
  come-back [frozen]         return to it, with a video that no longer moves if "frozen"
  offline, online            cut the connection, or bring it back
  screen-size <w> <h>        change the size of the screen, such as 1440 800 for a laptop
  see <text>                 wait until the text is on the screen
  gone <text>                wait until the text is not on the screen
  wait-video <state>         wait for playing, paused, ended or start
  video                      print what the video is doing now
  smoothness                 watch the playing video for 2 seconds, and print how many frames were drawn
  screen-lock                print whether the app is asking the phone to stay awake
  network                    print every request that could carry data out
  shot <feature>/<name>      save a screenshot, the accessibility tree and the state as evidence
  cleanup                    stop what launch started; evidence stays`;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const readRun = () => (fs.existsSync(runFile) ? JSON.parse(fs.readFileSync(runFile, "utf8")) : null);

// Everything that goes into the build, so a build from older code is noticed.
const sourceHash = () => {
  const hash = createHash("sha256");
  const add = (name) => {
    const full = path.join(root, name);
    if (!fs.existsSync(full)) return;
    if (fs.statSync(full).isDirectory()) {
      for (const child of fs.readdirSync(full).sort()) add(path.join(name, child));
    } else {
      hash.update(name).update(fs.readFileSync(full));
    }
  };
  ["src", "public", "scripts", "package.json", "pnpm-lock.yaml", "next.config.ts", "postcss.config.mjs"].forEach(add);
  return hash.digest("hex");
};

// A process id can be reused, so a process counts as ours only if its start time matches too.
const startedAt = (pid) => {
  const { stdout } = spawnSync("ps", ["-o", "stat=,lstart=", "-p", String(pid)], { encoding: "utf8" });
  const [state, ...time] = stdout.trim().split(/\s+/);
  // "Z" is a process that has stopped but is still listed.
  return !state || state.startsWith("Z") ? null : time.join(" ");
};
const isOurs = ({ pid, started }) => started !== null && startedAt(pid) === started;

const send = (socket, command, args) =>
  new Promise((resolve, reject) => {
    const request = http.request({ socketPath: socket, method: "POST", path: "/" }, (response) => {
      let body = "";
      response.on("data", (chunk) => (body += chunk));
      response.on("end", () => resolve(JSON.parse(body)));
    });
    request.on("error", reject);
    request.end(JSON.stringify({ command, args }));
  });

const freePort = () =>
  new Promise((resolve) => {
    const server = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

async function launch() {
  if (readRun()) fail("This checkout already has a run. Use it (doctor), or end it (cleanup) first.");
  if (!fs.existsSync(path.join(root, "node_modules"))) {
    execFileSync("pnpm", ["install", "--frozen-lockfile"], { cwd: root, stdio: "inherit" });
  }
  execFileSync("pnpm", ["build"], { cwd: root, stdio: "inherit" });

  const id = new Date().toISOString().replace(/[:.]/g, "-");
  const evidence = path.join(outputDir, "evidence", id);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "verify-dance-"));
  fs.mkdirSync(evidence, { recursive: true });
  const run = {
    id,
    port: await freePort(),
    buildId: fs.readFileSync(path.join(root, ".next/BUILD_ID"), "utf8").trim(),
    sourceHash: sourceHash(),
    commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
    evidence,
    scratch,
    socket: path.join(scratch, "control.sock"),
    processes: [],
  };

  const log = fs.openSync(path.join(evidence, "app.log"), "a");
  const keeper = spawn(process.execPath, [script, "keep-running", JSON.stringify(run)], {
    cwd: root,
    detached: true,
    stdio: ["ignore", log, log, "ipc"],
  });
  run.processes.push({ name: "keeper", pid: keeper.pid, started: startedAt(keeper.pid) });
  fs.writeFileSync(runFile, JSON.stringify(run, null, 2));

  const ready = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 60_000);
    keeper.on("message", (message) => {
      if (message.server) {
        run.processes.push(message.server);
        fs.writeFileSync(runFile, JSON.stringify(run, null, 2));
      }
      if (message.ready) {
        clearTimeout(timer);
        resolve(true);
      }
    });
    keeper.on("exit", () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
  if (!ready) {
    console.error(fs.readFileSync(path.join(evidence, "app.log"), "utf8"));
    await cleanup();
    fail("Launch failed. The log is above.");
  }
  keeper.disconnect();
  keeper.unref();
  console.log(`Ready at http://127.0.0.1:${run.port}\nEvidence: ${evidence}`);
}

async function doctor() {
  const run = readRun();
  if (!run) fail("No run in this checkout. Start one with launch.");
  const checks = {};
  for (const item of run.processes) checks[`${item.name} process is running`] = isOurs(item);
  const html = await fetch(`http://127.0.0.1:${run.port}`)
    .then((response) => response.text())
    .catch(() => "");
  checks["port serves Dance practice"] = html.includes("<title>Dance practice</title>");
  checks["port serves the build from launch"] = html.includes(run.buildId);
  checks["code has not changed since launch"] = sourceHash() === run.sourceHash;
  const page = await send(run.socket, "doctor", []).catch(() => null);
  checks["browser answers"] = page?.ok === true;
  checks["page has no errors"] = page?.result?.errors.length === 0;

  for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  for (const error of page?.result?.errors ?? []) console.log(`     ${error}`);
  console.log(`commit ${run.commit}, port ${run.port}, evidence ${run.evidence}`);
  if (Object.values(checks).includes(false)) process.exit(1);
}

async function cleanup() {
  const run = readRun();
  if (!run) return console.log("Nothing to clean up.");
  await send(run.socket, "stop", []).catch(() => {});
  const running = () => run.processes.filter(isOurs);
  for (let i = 0; i < 50 && running().length; i++) await new Promise((resolve) => setTimeout(resolve, 100));
  for (const { pid } of running()) process.kill(pid, "SIGKILL");
  fs.rmSync(run.scratch, { recursive: true, force: true });
  fs.rmSync(runFile);
  console.log(`Stopped. Evidence kept in ${run.evidence}`);
}

async function drive(command, args) {
  const run = readRun();
  if (!run) fail("No run in this checkout. Start one with launch.");
  const reply = await send(run.socket, command, args).catch((error) => fail(`${error.message}. Run doctor.`));
  // The transcript pairs every action with what it led to.
  fs.appendFileSync(
    path.join(run.evidence, "transcript.jsonl"),
    `${JSON.stringify({ at: new Date().toISOString(), command, args, ...reply })}\n`,
  );
  if (!reply.ok) fail(`FAIL ${command} ${args.join(" ")}\n${reply.error}`);
  console.log("result" in reply ? JSON.stringify(reply.result, null, 2) : "ok");
}

// The background process.
async function keepRunning(run) {
  const { chromium, devices } = await import("@playwright/test");

  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(run.port)],
    { cwd: root, stdio: ["ignore", "pipe", "inherit"] },
  );
  await new Promise((resolve, reject) => {
    server.on("exit", (code) => reject(new Error(`The server stopped with code ${code}`)));
    server.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      if (String(chunk).includes("Ready in")) resolve();
    });
  });
  process.send({ server: { name: "server", pid: server.pid, started: startedAt(server.pid) } });

  // Claude Code on the web ships its own Chromium; elsewhere Playwright's is used.
  const shipped = "/opt/pw-browsers/chromium";
  const browser = await chromium.launch(fs.existsSync(shipped) ? { executablePath: shipped } : {});
  const context = await browser.newContext({
    ...devices["iPhone 14"],
    // Off, so that going offline shows what the app does without a connection, and not a copy it kept.
    serviceWorkers: "block",
    defaultBrowserType: undefined,
    baseURL: `http://127.0.0.1:${run.port}`,
  });
  // A headless browser has no screen to keep on, so this stands in for the phone's wake lock and
  // counts what the app asks for.
  await context.addInitScript(() => {
    window.verifyScreenLocks = 0;
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        request: async () => {
          window.verifyScreenLocks += 1;
          return { release: async () => void (window.verifyScreenLocks -= 1) };
        },
      },
    });
  });

  // Playwright's pages always count as visible, so this stands in for the browser going to the background.
  await context.addInitScript(() => {
    let away = false;
    let waiting = [];
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => frame((now) => void (away ? waiting.push(callback) : callback(now)));
    Object.defineProperty(document, "visibilityState", { get: () => (away ? "hidden" : "visible") });
    Object.defineProperty(document, "hidden", { get: () => away });
    window.verifySetAway = (value) => {
      away = value;
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
      if (!away) waiting.splice(0).forEach(window.requestAnimationFrame);
    };
  });

  const page = await context.newPage();
  page.setDefaultTimeout(TIMEOUT);
  const errors = [];
  const outgoing = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    const { url } = message.location();
    // The app has no icon yet, and every browser asks for one.
    if (message.type() === "error" && !url.endsWith("/favicon.ico")) errors.push(`${message.text()} ${url}`);
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    const elsewhere = url.protocol.startsWith("http") && url.port !== String(run.port);
    if (request.method() !== "GET" || elsewhere) outgoing.push(`${request.method()} ${request.url()}`);
  });

  const button = (name) => page.getByRole("button", { name, exact: true });
  const video = page.locator("video");
  const videoState = async () =>
    (await video.count())
      ? video.evaluate((element) => ({
          playing: !element.paused,
          ended: element.ended,
          seconds: element.currentTime,
          length: element.duration,
          size: `${element.videoWidth}x${element.videoHeight}`,
          fit: getComputedStyle(element).objectFit,
          speed: element.playbackRate,
          mirrored: getComputedStyle(element).scale.startsWith("-1"),
        }))
      : null;
  const videoStates = {
    playing: (state) => state.playing && state.seconds > 0.3,
    paused: (state) => !state.playing && !state.ended,
    ended: (state) => state.ended,
    start: (state) => !state.playing && state.seconds < 0.1 && state.size !== "0x0",
  };
  const screenLock = () => page.evaluate(() => ({ held: window.verifyScreenLocks }));

  const startAsNew = async ({ guideSeen }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    // Starts as a new dancer, without the dances of an earlier recipe.
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.deleteDatabase("dance-practice");
          request.onsuccess = resolve;
          request.onerror = reject;
        }),
    );
    await page.evaluate((seen) => {
      for (const screen of ["guide-seen", "home-screen-seen"]) {
        if (seen) localStorage.setItem(screen, "yes");
        else localStorage.removeItem(screen);
      }
    }, guideSeen);
    await page.reload({ waitUntil: "networkidle" });
  };

  const commands = {
    doctor: async () => ({ url: page.url(), errors }),
    open: () => startAsNew({ guideSeen: true }),
    "first-visit": () => startAsNew({ guideSeen: false }),
    reopen: async () => void (await page.goto("/", { waitUntil: "networkidle" })),
    write: async (text) => void (await page.getByRole("textbox").fill(text)),
    dances: async () =>
      page.getByRole("main").getByRole("listitem").evaluateAll((items) =>
        items.map((item) => ({ name: item.innerText, picture: !!item.querySelector("img")?.naturalWidth })),
      ),
    pick: async (name, file) => {
      const full = path.resolve(root, file);
      if (!fs.existsSync(full)) throw new Error(`No file at ${full}`);
      const chooser = page.waitForEvent("filechooser");
      await Promise.all([chooser, button(name).click()]);
      await (await chooser).setFiles(full);
    },
    click: async (name) => void (await button(name).click()),
    offline: async () => void (await context.setOffline(true)),
    online: async () => void (await context.setOffline(false)),
    "save-video": async () => {
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: /^Save video/ }).click();
      const file = path.join(run.evidence, (await download).suggestedFilename());
      await (await download).saveAs(file);
      return { file, bytes: fs.statSync(file).size };
    },
    "tap-video": async () => void (await video.click()),
    "tap-filmstrip": async (percent) => {
      const { x, y, width, height } = await page.getByTestId("filmstrip").boundingBox();
      await page.touchscreen.tap(x + (width * Number(percent)) / 100, y + height / 2);
    },
    "slide-speed": async (speed) => {
      const line = page.getByRole("slider", { name: "Slide to change the speed" });
      const { x, y, width, height } = await line.boundingBox();
      // The fader is 40 pixels wide, so its middle stops 20 pixels from either end.
      const at = (value) => x + 20 + ((value - 0.25) / 0.75) * (width - 40);
      await page.mouse.move(at(Number(await line.inputValue())), y + height / 2);
      await page.mouse.down();
      await page.mouse.move(at(Number(speed)), y + height / 2, { steps: 10 });
      await page.mouse.up();
    },
    layout: async () =>
      video.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const scale = Math.min(box.width / element.videoWidth, box.height / element.videoHeight);
        const width = element.videoWidth * scale;
        const height = element.videoHeight * scale;
        const x = box.x + (box.width - width) / 2;
        const y = box.y + (box.height - height) / 2;
        const buttons = [...document.querySelectorAll("button")].filter(
          (item) => getComputedStyle(item).visibility === "visible",
        );
        const name = (item) => item.ariaLabel ?? item.innerText;
        const boxOf = (item) => item.getBoundingClientRect();
        return {
          picture: `${Math.round(width)}x${Math.round(height)}`,
          screen: `${innerWidth}x${innerHeight}`,
          percentOfScreen: Math.round((100 * width * height) / (innerWidth * innerHeight)),
          buttons: buttons.map(name),
          overPicture: buttons
            .filter((item) => {
              const { left, right, top, bottom } = boxOf(item);
              return right > x + 1 && left < x + width - 1 && bottom > y + 1 && top < y + height - 1;
            })
            .map(name),
          under44: buttons.filter((item) => boxOf(item).width < 43.5 || boxOf(item).height < 43.5).map(name),
        };
      }),
    filmstrip: async () => ({
      ...(await page.getByTestId("filmstrip").evaluate((element) => ({
        scrollable: element.scrollWidth > element.clientWidth + 1,
        width: element.scrollWidth,
        pictures: element.querySelectorAll("img").length,
        differentPictures: new Set([...element.querySelectorAll("img")].map((image) => image.src)).size,
      }))),
      place: await page.getByRole("slider", { name: "Place in the video" }).getAttribute("aria-valuetext"),
    }),
    "drag-marker": async (pixels) => {
      const { x, y, width, height } = await page.getByTestId("place-marker").boundingBox();
      const from = x + width / 2;
      await page.mouse.move(from, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(from + Number(pixels), y + height / 2, { steps: 10 });
      await page.mouse.up();
    },
    "drag-loop": async (part, pixels) => {
      const names = { start: "Loop start", end: "Loop end", whole: "Whole loop" };
      if (!names[part]) throw new Error(`Use one of: ${Object.keys(names).join(", ")}`);
      const { x, y, width, height } = await page.getByRole("slider", { name: names[part] }).boundingBox();
      // The outer side of a handle, clear of the middle of the loop.
      const from = x + width * { start: 0.25, end: 0.75, whole: 0.5 }[part];
      await page.mouse.move(from, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(from + Number(pixels), y + height / 2, { steps: 10 });
      await page.mouse.up();
    },
    loop: async () => {
      const whole = page.getByRole("slider", { name: "Whole loop" });
      return (await whole.count()) ? whole.getAttribute("aria-valuetext") : null;
    },
    "tap-count": async (tempo, from) => {
      const area = await page.getByRole("button", { name: /Tap on every beat/ }).boundingBox();
      for (let tap = 0; tap < 8; tap += 1) {
        // The video's own time, so it doesn't matter how slowly it plays here.
        const moment = Number(from) + (tap * 60) / Number(tempo);
        await page.waitForFunction((moment) => document.querySelector("video").currentTime >= moment, moment);
        await page.touchscreen.tap(area.x + area.width / 2, area.y + area.height / 2);
      }
    },
    count: async () => {
      const text = async (part) => ((await part.count()) ? part.textContent() : null);
      return {
        says: await text(page.getByRole("group", { name: "8-count" }).getByRole("status")),
        number: await text(page.getByTestId("count-number")),
        lines: await page.getByTestId("count-line").count(),
      };
    },
    leave: async () => void (await page.evaluate(() => window.verifySetAway(true))),
    "come-back": async (how) => {
      if (how && how !== "frozen") throw new Error('Use come-back, or come-back frozen');
      // Like some iPhones: the video says it plays, but stands still until it's opened again.
      if (how) {
        await video.evaluate((element) => {
          const { pause, load } = HTMLMediaElement.prototype;
          pause.call(element);
          let paused = true;
          Object.defineProperty(element, "paused", { configurable: true, get: () => paused });
          element.play = async () => void (paused = false);
          element.pause = () => void (paused = true);
          element.load = () => {
            for (const name of ["paused", "play", "pause", "load"]) Reflect.deleteProperty(element, name);
            load.call(element);
          };
        });
      }
      await page.evaluate(() => window.verifySetAway(false));
    },
    see: async (text) => void (await page.getByText(text, { exact: true }).waitFor()),
    gone: async (text) => void (await page.getByText(text, { exact: true }).waitFor({ state: "hidden" })),
    "wait-video": async (name) => {
      const matches = videoStates[name];
      if (!matches) throw new Error(`Use one of: ${Object.keys(videoStates).join(", ")}`);
      const end = Date.now() + TIMEOUT;
      let state;
      while (Date.now() < end) {
        state = await videoState();
        if (state && matches(state)) return state;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`The video never reached "${name}". It was ${JSON.stringify(state)}`);
    },
    video: videoState,
    smoothness: async () => {
      if (!(await videoState())?.playing) throw new Error("Play the video first");
      return video.evaluate(
        (element) =>
          new Promise((resolve) => {
            const before = element.getVideoPlaybackQuality();
            const start = performance.now();
            let frames = 0;
            requestAnimationFrame(function count(now) {
              frames += 1;
              if (now - start < 2000) return void requestAnimationFrame(count);
              const after = element.getVideoPlaybackQuality();
              resolve({
                screenFramesPerSecond: Math.round((frames * 1000) / (now - start)),
                videoFrames: after.totalVideoFrames - before.totalVideoFrames,
                dropped: after.droppedVideoFrames - before.droppedVideoFrames,
              });
            });
          }),
      );
    },
    "screen-size": async (width, height) =>
      void (await page.setViewportSize({ width: Number(width), height: Number(height) })),
    "screen-lock": screenLock,
    network: async () => ({ outgoing }),
    shot: async (name) => {
      const file = path.join(run.evidence, name);
      if (!file.startsWith(run.evidence + path.sep)) throw new Error("Use <feature>/<name>");
      fs.mkdirSync(path.dirname(file), { recursive: true });
      await page.screenshot({ path: `${file}.png` });
      fs.writeFileSync(`${file}.aria.txt`, `${await page.locator("body").ariaSnapshot()}\n`);
      const state = { video: await videoState(), screenLock: await screenLock(), outgoing, errors };
      fs.writeFileSync(`${file}.json`, `${JSON.stringify(state, null, 2)}\n`);
      return { saved: `${file}.{png,aria.txt,json}` };
    },
  };

  const stop = async () => {
    await browser.close().catch(() => {});
    server.removeAllListeners("exit");
    server.kill();
    process.exit(0);
  };
  process.on("SIGTERM", stop);

  http
    .createServer(async (request, response) => {
      let body = "";
      for await (const chunk of request) body += chunk;
      const { command, args } = JSON.parse(body);
      if (command === "stop") {
        response.end(JSON.stringify({ ok: true }));
        return void response.on("close", stop);
      }
      let reply;
      try {
        if (!Object.hasOwn(commands, command)) throw new Error(`Unknown command: ${command}`);
        reply = { ok: true, result: await commands[command](...args) };
      } catch (error) {
        reply = { ok: false, error: stripVTControlCharacters(error.message) };
      }
      response.end(JSON.stringify(reply));
    })
    .listen(run.socket, async () => {
      await commands.open();
      process.send({ ready: true });
    });
}

const [command, ...args] = process.argv.slice(2);
if (!command) console.log(usage);
else if (command === "launch") await launch();
else if (command === "doctor") await doctor();
else if (command === "cleanup") await cleanup();
else if (command === "keep-running") await keepRunning(JSON.parse(args[0]));
else await drive(command, args);
