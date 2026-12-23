import { Application } from "pixi.js";
import { Lights } from "./lights";
import { Room } from "./room";
import { Sim, STEP } from "./sim";
import { Sounds } from "./sound";
import { View } from "./view";

const CAPTION_SECONDS = 5;
const TOUCH_LIFT = 0.6;
const MOUSE_LIFT = 0.25;
/** How long everything has to come to rest before it's seen. */
const SETTLE_SECONDS = 3;

const app = new Application();
await app.init({
  resizeTo: window,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio, 2),
  background: 0x2b1d1c,
});
document.body.prepend(app.canvas);

const sim = new Sim();
const lights = new Lights(sim.limbs);
const now = new Date();
const room = new Room(now.getHours() + now.getMinutes() / 60);
const view = new View(app, sim, lights, room);
for (let i = 0; i < SETTLE_SECONDS / STEP; i++) sim.step();
sim.takeEvents();
const sounds = new Sounds();
const caption = document.querySelector<HTMLElement>("#caption")!;

function showCaption() {
  caption.textContent = "How lovely.";
  caption.classList.add("shown");
  setTimeout(() => caption.classList.remove("shown"), CAPTION_SECONDS * 1000);
}

app.canvas.classList.add("shown");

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
    if (event.type === "full") showCaption();
  }
  lights.step(seconds);
  // The clock keeps the real time, even after the page has been hidden.
  const nowAt = Date.now();
  room.step((nowAt - clockAt) / 1000);
  clockAt = nowAt;
  view.draw(seconds);
});
app.renderer.on("resize", () => view.resize());

const { canvas } = app;
canvas.addEventListener("pointerdown", (event) => {
  sounds.unlock();
  const point = view.toWorld(event.clientX, event.clientY);
  if (room.flip(point)) return sounds.click();
  if (room.grab(event.pointerId, point)) return canvas.setPointerCapture(event.pointerId);
  if (lights.tap(point)) return sounds.play({ type: "bulb" });
  const lift = event.pointerType === "touch" ? TOUCH_LIFT : MOUSE_LIFT;
  if (sim.grab(event.pointerId, point, lift)) {
    canvas.setPointerCapture(event.pointerId);
  }
});
canvas.addEventListener("pointermove", (event) => {
  const point = view.toWorld(event.clientX, event.clientY);
  if (room.move(event.pointerId, point)) sounds.tick();
  sim.move(event.pointerId, point);
});
for (const type of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(type, (event) => {
    sounds.unlock();
    room.release(event.pointerId);
    sim.release(event.pointerId);
  });
}
for (const type of ["contextmenu", "gesturestart"]) {
  document.addEventListener(type, (event) => event.preventDefault());
}
