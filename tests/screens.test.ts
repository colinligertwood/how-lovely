import { describe, expect, test } from "vitest";
import { Camera } from "../src/camera";
import { HEARTH, LIMBS, fitRoom, starTop, trunkTop } from "../src/layout";
import { LEFT, run, started } from "./helpers";

const SCREENS: [name: string, width: number, height: number][] = [
  ["phone", 390, 760],
  ["phone in a browser", 390, 664],
  ["long phone", 430, 932],
  ["phone on its side", 844, 390],
  ["small phone on its side", 667, 375],
  ["tablet", 820, 1180],
  ["tablet on its side", 1180, 820],
  ["laptop", 1440, 790],
  ["widescreen", 1920, 960],
  ["ultrawide", 2560, 1100],
  ["square", 800, 800],
];

describe.each(SCREENS)("on a %s", (_, width, height) => {
  const frame = fitRoom(width, height);

  test("the tree is a little taller than it's wide", () => {
    const wide = [1, -1].map((side) => Math.max(...LIMBS.filter(({ dir }) => dir === side).map(({ length }) => length)));
    const shape = trunkTop(frame.top) / (wide[0]! + wide[1]!);
    expect(shape).toBeGreaterThan(1.1);
    expect(shape).toBeLessThan(1.35);
  });

  test("the room covers the screen", () => {
    expect(frame.right - frame.left).toBeGreaterThanOrEqual(frame.across - 1e-9);
    expect(frame.across * frame.scale).toBeCloseTo(width, 5);
    expect(frame.up * frame.scale).toBeCloseTo(height, 5);
  });
});

test("nothing stands where the system keeps the bottom of the screen for its gestures", () => {
  const [height, edge] = [852, 34];
  const { scale, below, up, top } = fitRoom(393, height, edge);
  expect(below * scale).toBeGreaterThan(edge);
  expect(up * scale).toBeCloseTo(height, 5);
  expect(top + below).toBeCloseTo(up, 5);
});

test.each(SCREENS.filter(([name]) => name !== "small phone on its side"))("a bauble is large enough to touch on a %s", (_, width, height) => {
  expect(fitRoom(width, height).scale * 0.4).toBeGreaterThan(36);
});

describe("the camera", () => {
  const phone = (width = 390, height = 760) => {
    const camera = new Camera();
    camera.fit(fitRoom(width, height));
    camera.skipOpening();
    camera.start();
    settle(camera);
    return camera;
  };
  const settle = (camera: Camera, seconds = 4) => {
    for (let i = 0; i < seconds * 60; i++) camera.step(1 / 60);
  };
  const middle = (camera: Camera) => camera.x + camera.frame.across / 2;

  test.each(SCREENS)("crosses the room from the fire to the tree, and waits there, on a %s", (_, width, height) => {
    const camera = new Camera();
    camera.fit(fitRoom(width, height));
    expect(camera.x).toBeCloseTo(camera.frame.left, 5);
    expect(camera.isWaiting).toBe(false);
    let { x } = camera;
    for (let i = 0; i < 8 * 60; i++) {
      camera.step(1 / 60);
      const across = width / camera.scale;
      expect(Math.abs(camera.x - x)).toBeLessThan(0.08);
      expect(camera.x + across).toBeLessThanOrEqual(camera.frame.right + 1e-9);
      ({ x } = camera);
    }
    expect(camera.isWaiting).toBe(true);
    expect(camera.scale).toBeCloseTo(camera.frame.scale, 5);
    expect(camera.y + camera.frame.up).toBeGreaterThanOrEqual(starTop(camera.frame.top) - 1e-9);
    const { x: rested } = camera;
    camera.start();
    settle(camera);
    expect(camera.x).toBeCloseTo(rested, 5);
    expect(camera.x + camera.frame.across).toBeCloseTo(camera.frame.right, 2);
    expect(camera.y).toBeCloseTo(-0.12, 2);
  });

  test("rests at whichever end it's dragged nearer to", () => {
    const camera = phone();
    settle(camera);
    for (const [to, end] of [[120, "tree"], [320, "fire"]] as const) {
      settle(camera);
      camera.grab(1, { x: 20, y: 300 });
      for (let x = 20; x <= to; x += 2) camera.move(1, { x, y: 300 }, 1);
      camera.release(1);
      settle(camera);
      expect(Math.abs(middle(camera) - (end === "tree" ? 0 : HEARTH.x))).toBeLessThan(0.6);
    }
  });

  test("follows what's carried to the side of the screen", () => {
    const camera = phone();
    camera.carry(1, { x: 200, y: 400 }, 0.6);
    camera.move(1, { x: 5, y: 400 }, 0.1);
    settle(camera, 2);
    expect(camera.x).toBeCloseTo(camera.frame.left, 5);
  });

  test("stays put while something picked up at the side is only lifted", () => {
    const camera = phone();
    settle(camera);
    const { x } = camera;
    camera.carry(1, { x: 20, y: 600 }, 0.6);
    camera.move(1, { x: 22, y: 400 }, 0.1);
    settle(camera, 1);
    expect(camera.x).toBe(x);
  });

  test("goes up to the top of the tree on a phone on its side", () => {
    const camera = phone(844, 390);
    settle(camera);
    camera.carry(1, { x: 500, y: 300 }, 0.6);
    camera.move(1, { x: 500, y: 20 }, 0.1);
    settle(camera, 2);
    camera.release(1);
    settle(camera);
    expect(camera.y + camera.frame.up).toBeCloseTo(camera.frame.top, 5);
  });

  test("has nowhere to go when the whole room is in view", () => {
    const camera = phone(1440, 790);
    const { x, y } = camera;
    camera.grab(1, { x: 700, y: 300 });
    camera.move(1, { x: 200, y: 500 }, 0.1);
    camera.release(1);
    settle(camera);
    expect([camera.x, camera.y]).toEqual([x, y]);
  });
});

test("the presents make room for each other in a narrower room", () => {
  const sim = started();
  sim.fit(LEFT, 2.05, 7.9);
  run(sim, 4);
  for (const { body, plan } of sim.presents.all) {
    const { x, y } = body.getPosition();
    expect(x).toBeGreaterThan(LEFT);
    expect(x).toBeLessThan(2.05);
    expect(y, plan.inside).toBeLessThan(1.6);
  }
});
