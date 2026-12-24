import { Application } from "pixi.js";
import { Camera } from "./camera";
import { Cat } from "./cat";
import { Hearth } from "./hearth";
import { BASKET, type Card, FIRE, LEAST_HEIGHT, cardAt, windowPlace } from "./layout";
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

/** A touch on an empty place that's shorter than this, in milliseconds, and moves less than this, in pixels, is a tap. */
const TAP_TIME = 350;
const TAP_REACH = 12;
/** How loud the fire's noises are to the cat, from 0 to 1. A poke only turns its ears. */
const POKE_HEARD = 0.15;
const SPIT_HEARD = 0.5;
/** Where the chimney is, from the left of the window, in metres. A gust reaches it first. */
const CHIMNEY = FIRE.x - windowPlace(LEAST_HEIGHT).left;
/** How much more the fire crackles in the hardest gust, as a part of what it does at its hottest. */
const DRAFT_CRACKLE = 0.5;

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
const hearth = new Hearth();
const camera = new Camera();
const view = new View(app, sim, lights, room, radio, cat, hearth, camera, matchMedia("(pointer: coarse)").matches ? "Touch to start" : "Click to start", edge);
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
let wasFull = false;
let clockAt = Date.now();
app.ticker.add((ticker) => {
  const seconds = Math.min(ticker.deltaMS / 1000, 0.1);
  owed += seconds;
  while (owed >= STEP) {
    sim.step();
    owed -= STEP;
  }
  hearth.step(seconds, view.wind.gusting(CHIMNEY));
  for (const event of hearth.takeEvents()) {
    sounds.play(event);
    cat.hear(event.type === "basket" ? BASKET.x : FIRE.x, POKE_HEARD);
  }
  for (const event of sim.takeEvents()) {
    sounds.play(event);
    if ("floorAt" in event && event.floorAt !== null) cat.hear(event.floorAt, event.strength);
    if (event.type === "gulp") hearth.swallow();
    if (event.type === "spit") {
      hearth.cough();
      cat.hear(FIRE.x, SPIT_HEARD);
      cat.stare(2.4);
    }
    if (event.type !== "full") continue;
    view.reward.show();
  }
  if (camera.isWaiting) view.banner.show();
  if (started !== null) {
    started += seconds;
    if (sounds.isOn || started > SOUND_SECONDS) sim.undress();
  }
  if (wasFull && !sim.isFull) view.reward.leave();
  wasFull = sim.isFull;
  const words = view.reward.isShown ? "How lovely." : "";
  if (caption.textContent !== words) caption.textContent = words;
  lights.step(seconds);
  cat.step(seconds);
  radio.step(seconds);
  sounds.listen(radio);
  sounds.warm(Math.min(hearth.heat + DRAFT_CRACKLE * hearth.draft, 1));
  sounds.draft(hearth.draft);
  sounds.purr(cat.purr);
  // The clock keeps the real time, even after the page has been hidden.
  const nowAt = Date.now();
  room.step((nowAt - clockAt) / 1000);
  clockAt = nowAt;
  if (camera.step(seconds)) {
    for (const [id, { at }] of pointers) {
      sim.move(id, camera.toWorld(at));
      hearth.move(id, camera.toWorld(at));
    }
  }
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

/** What happens when each of the Christmas cards is tapped. */
const surprises: Record<Card, () => void> = {
  santa() {
    camera.showTree();
    view.sleigh.call();
  },
  cat() {
    cat.wake();
    sounds.chirrup();
  },
  tree() {
    camera.showTree();
    if (!view.reward.isShown) sim.decorate();
  },
  snowman() {
    camera.showTree();
    view.wind.blow();
  },
  candles() {
    hearth.blaze();
  },
  bell() {
    camera.showTree();
    sim.shiver();
  },
};

/** A tap on a place where there's nothing to pick up. */
function tap(point: { x: number; y: number }) {
  if (hearth.poke(point)) return;
  const card = cardAt(point);
  if (!card) return;
  sounds.flick();
  surprises[card]();
}

interface Pointer {
  /** Where it is on the screen, and when it last moved. */
  at: { x: number; y: number };
  when: number;
  /** Where and when it went down on an empty place, until it has moved too far for a tap. */
  down: { at: { x: number; y: number }; when: number } | null;
}

/** The pointers that are down. */
const pointers = new Map<number, Pointer>();

const { canvas } = app;
canvas.addEventListener("pointerdown", (event) => {
  sounds.unlock();
  if (started === null) return;
  const { pointerId: id } = event;
  const at = { x: event.clientX, y: event.clientY };
  const point = camera.toWorld(at);
  if (lights.tap(point)) return sounds.play({ type: "bulb" });
  canvas.setPointerCapture(id);
  const pointer: Pointer = { at, when: event.timeStamp, down: null };
  pointers.set(id, pointer);
  if (room.dimmer.grab(id, point) || room.grab(id, point) || radio.grab(id, point)) return;
  const lift = event.pointerType === "touch" ? TOUCH_LIFT : MOUSE_LIFT;
  if (sim.grab(id, point, lift) || hearth.grab(id, point, lift)) return camera.carry(id, at, lift);
  if (view.globe.touch(point) || cat.grab(id, point)) return;
  pointer.down = { at, when: event.timeStamp };
  camera.grab(id, at);
});
canvas.addEventListener("pointermove", (event) => {
  const { pointerId: id, timeStamp: when } = event;
  const before = pointers.get(id);
  if (!before) return;
  const at = { x: event.clientX, y: event.clientY };
  const { down } = before;
  pointers.set(id, { at, when, down: down && Math.hypot(at.x - down.at.x, at.y - down.at.y) < TAP_REACH ? down : null });
  camera.move(id, at, (when - before.when) / 1000);
  const point = camera.toWorld(at);
  if (room.move(id, point)) sounds.tick();
  sounds.dimmer(room.dimmer.move(id, point));
  sounds.knob(radio.move(id, point));
  sim.move(id, point);
  hearth.move(id, point);
  cat.move(id, point);
});
for (const type of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(type, ({ pointerId: id, timeStamp }) => {
    sounds.unlock();
    if (started === null) return type === "pointerup" ? begin() : undefined;
    const down = pointers.get(id)?.down;
    pointers.delete(id);
    camera.release(id);
    if (type === "pointerup" && down && timeStamp - down.when < TAP_TIME) tap(camera.toWorld(down.at));
    room.release(id);
    sounds.dimmer(room.dimmer.release(id));
    sim.release(id);
    hearth.release(id);
    cat.release(id);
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
