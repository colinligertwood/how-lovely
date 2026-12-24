import { Application } from "pixi.js";
import { Camera } from "./camera";
import { Cat } from "./cat";
import { Lights } from "./lights";
import { Radio, STATIONS, USUAL_VOLUME } from "./radio";
import { Room } from "./room";
import { Sim, STEP } from "./sim";
import { Sounds } from "./sound";
import { View } from "./view";

const TOUCH_LIFT = 0.6;
const MOUSE_LIFT = 0.25;
/** How long everything has to come to rest before it's seen. */
const SETTLE_SECONDS = 3;
/** The longest that everything waits to fall until the sound can be heard, in seconds. */
const SOUND_SECONDS = 0.6;

const VOLUME_KEY = "how-lovely-volume";
const STATION_KEY = "how-lovely-station";

/** Fills the screen, and is what the picture is fitted to. The canvas inside it never changes its size. */
const frame = document.querySelector<HTMLElement>("#screen")!;

/** How much of the bottom of the screen the system keeps for its own gestures, in pixels. */
const edge = () => parseFloat(getComputedStyle(frame).paddingBottom) || 0;

const app = new Application();
await app.init({
  width: frame.clientWidth,
  height: frame.clientHeight,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio, 2),
  background: 0x2b1d1c,
});
frame.append(app.canvas);

const sim = new Sim();
const lights = new Lights(sim.limbs);
const now = new Date();
const room = new Room(now.getHours() + now.getMinutes() / 60);
const radio = new Radio(savedVolume(), savedStation());
const cat = new Cat();
const camera = new Camera();
const view = new View(app, sim, lights, room, radio, cat, camera, matchMedia("(pointer: coarse)").matches ? "Touch to start" : "Click to start", edge);
if (matchMedia("(prefers-reduced-motion: reduce)").matches) camera.skipOpening();
sim.dress();
for (let i = 0; i < SETTLE_SECONDS / STEP; i++) sim.step();
sim.takeEvents();
const sounds = new Sounds();
sounds.listen(radio);
/** Says what's painted, for a screen reader. */
const caption = document.querySelector<HTMLElement>("#caption")!;

/** The volume the radio was left at. A browser may refuse to keep it. */
function savedVolume(): number {
  try {
    const saved = parseFloat(localStorage.getItem(VOLUME_KEY) ?? "");
    return Number.isFinite(saved) ? saved : USUAL_VOLUME;
  } catch {
    return USUAL_VOLUME;
  }
}

/** What the radio was left tuned to. */
function savedStation() {
  try {
    const saved = localStorage.getItem(STATION_KEY);
    return STATIONS.find((song) => song === saved);
  } catch {
    return undefined;
  }
}

app.canvas.classList.add("shown");

/** How long it is since the game was started, or null before that. */
let started: number | null = null;
let owed = 0;
let clockAt = Date.now();
app.ticker.add((ticker) => {
  const seconds = Math.min(ticker.deltaMS / 1000, 0.1);
  owed += seconds;
  while (owed >= STEP) {
    sim.step();
    owed -= STEP;
  }
  for (const event of sim.takeEvents()) {
    sounds.play(event);
    if ("floorAt" in event && event.floorAt !== null) cat.hear(event.floorAt, event.strength);
    if (event.type !== "full") continue;
    view.reward.show();
    caption.textContent = "How lovely.";
  }
  if (camera.isWaiting) view.banner.show();
  if (started !== null) {
    started += seconds;
    if (sounds.isOn || started > SOUND_SECONDS) sim.undress();
  }
  if (!sim.isFull) {
    view.reward.leave();
    caption.textContent = "";
  }
  lights.step(seconds);
  cat.step(seconds);
  radio.step(seconds);
  sounds.listen(radio);
  // The clock keeps the real time, even after the page has been hidden.
  const nowAt = Date.now();
  room.step((nowAt - clockAt) / 1000);
  clockAt = nowAt;
  if (camera.step(seconds)) for (const [id, { at }] of pointers) sim.move(id, camera.toWorld(at));
  view.draw(seconds);
});
let edgeBefore = edge();
new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = frame;
  if (width === 0 || height === 0 || (width === app.screen.width && height === app.screen.height && edge() === edgeBefore)) return;
  edgeBefore = edge();
  app.renderer.resize(width, height);
  view.resize();
  app.render();
}).observe(frame);

/** The end of a touch hurries the opening, and once the banner is up, starts the game. A browser lets sound start then too. */
function begin() {
  if (!camera.isWaiting) return camera.hurry();
  started = 0;
  view.banner.leave();
  camera.start();
}

/** Where each pointer that's down is on the screen, and when it last moved. */
const pointers = new Map<number, { at: { x: number; y: number }; when: number }>();

const { canvas } = app;
canvas.addEventListener("pointerdown", (event) => {
  sounds.unlock();
  if (started === null) return;
  const { pointerId: id } = event;
  const at = { x: event.clientX, y: event.clientY };
  const point = camera.toWorld(at);
  if (lights.tap(point)) return sounds.play({ type: "bulb" });
  canvas.setPointerCapture(id);
  pointers.set(id, { at, when: event.timeStamp });
  if (room.dimmer.grab(id, point) || room.grab(id, point) || radio.grab(id, point)) return;
  const lift = event.pointerType === "touch" ? TOUCH_LIFT : MOUSE_LIFT;
  if (sim.grab(id, point, lift)) camera.carry(id, at, lift);
  else camera.grab(id, at);
});
canvas.addEventListener("pointermove", (event) => {
  const { pointerId: id, timeStamp: when } = event;
  const before = pointers.get(id);
  if (!before) return;
  const at = { x: event.clientX, y: event.clientY };
  pointers.set(id, { at, when });
  camera.move(id, at, (when - before.when) / 1000);
  const point = camera.toWorld(at);
  if (room.move(id, point)) sounds.tick();
  sounds.dimmer(room.dimmer.move(id, point));
  sounds.knob(radio.move(id, point));
  sim.move(id, point);
});
for (const type of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(type, ({ pointerId: id }) => {
    sounds.unlock();
    if (started === null) return type === "pointerup" ? begin() : undefined;
    pointers.delete(id);
    camera.release(id);
    room.release(id);
    sounds.dimmer(room.dimmer.release(id));
    sim.release(id);
    sounds.knob(radio.release(id));
    try {
      localStorage.setItem(VOLUME_KEY, String(radio.volume));
      localStorage.setItem(STATION_KEY, radio.song);
    } catch {
      // The radio starts on its first station, at its usual volume, next time.
    }
  });
}
canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    camera.scroll(event.deltaX, event.deltaY);
  },
  { passive: false },
);
for (const type of ["contextmenu", "gesturestart"]) {
  document.addEventListener(type, (event) => event.preventDefault());
}
