import { Application } from "pixi.js";
import { Sim, STEP } from "./sim";
import { Sounds } from "./sound";
import { View } from "./view";

const CAPTION_SECONDS = 5;
const TOUCH_LIFT = 0.6;
const MOUSE_LIFT = 0.25;

const app = new Application();
await app.init({
  resizeTo: window,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio, 2),
  background: 0x6f5a4a,
});
document.body.prepend(app.canvas);

const sim = new Sim();
const view = new View(app, sim);
const sounds = new Sounds();
const caption = document.querySelector<HTMLElement>("#caption")!;

function showCaption() {
  caption.textContent = "How lovely.";
  caption.classList.add("shown");
  setTimeout(() => caption.classList.remove("shown"), CAPTION_SECONDS * 1000);
}

let owed = 0;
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
  view.draw(seconds);
});
app.renderer.on("resize", () => view.resize());

const { canvas } = app;
canvas.addEventListener("pointerdown", (event) => {
  sounds.unlock();
  const lift = event.pointerType === "touch" ? TOUCH_LIFT : MOUSE_LIFT;
  if (sim.grab(event.pointerId, view.toWorld(event.clientX, event.clientY), lift)) {
    canvas.setPointerCapture(event.pointerId);
  }
});
canvas.addEventListener("pointermove", (event) => {
  sim.move(event.pointerId, view.toWorld(event.clientX, event.clientY));
});
for (const type of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(type, (event) => {
    sounds.unlock();
    sim.release(event.pointerId);
  });
}
for (const type of ["contextmenu", "gesturestart"]) {
  document.addEventListener(type, (event) => event.preventDefault());
}
