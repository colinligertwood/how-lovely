import { describe, expect, test } from "vitest";
import { Cat } from "../src/cat";
import { CAT } from "../src/layout";
import { Sim } from "../src/sim";
import { LEFT, RIGHT, seeded } from "./helpers";

/** Moves the cat on, and returns how high it jumped. */
function wait(cat: Cat, seconds: number) {
  let highest = 0;
  for (let i = 0; i < seconds * 60; i++) {
    cat.step(1 / 60);
    highest = Math.max(highest, cat.height);
  }
  return highest;
}

describe("the cat", () => {
  test("sleeps while it's quiet", () => {
    const cat = new Cat();
    expect(wait(cat, 60)).toBe(0);
    expect(cat.head).toBe(0);
    expect(cat.eyes).toBe(0);
  });

  test("only turns an ear at a soft sound", () => {
    const cat = new Cat();
    cat.hear(0, 0.1);
    cat.step(0.03);
    expect(Math.abs(cat.ears)).toBeGreaterThan(0.3);
    wait(cat, 1);
    expect(cat.head).toBe(0);
  });

  test("looks up at where something fell, then goes back to sleep", () => {
    const cat = new Cat();
    cat.hear(CAT.x + 5, 0.6);
    expect(wait(cat, 1)).toBe(0);
    expect(cat.head).toBeGreaterThan(0.9);
    expect(cat.look).toBeGreaterThan(0.9);
    wait(cat, 12);
    expect(cat.head).toBeLessThan(0.05);
    expect(cat.eyes).toBe(0);
  });

  test("jumps at a crash, but not again straight away", () => {
    const cat = new Cat();
    cat.hear(CAT.x + 2, 1);
    expect(wait(cat, 1)).toBeGreaterThan(0.08);
    expect(cat.height).toBe(0);
    cat.hear(CAT.x + 2, 1);
    expect(wait(cat, 1)).toBe(0);
  });
});

test("the cat purrs for a few seconds once it settles, unless it's woken again", () => {
  const cat = new Cat();
  wait(cat, 5);
  expect(cat.purr).toBe(0);
  cat.wake();
  wait(cat, 8.5);
  expect(cat.purr).toBe(0);
  wait(cat, 4);
  expect(cat.purr).toBeGreaterThan(0.9);
  cat.wake();
  wait(cat, 0.5);
  expect(cat.purr).toBeLessThan(0.01);
  wait(cat, 25);
  expect(cat.purr).toBe(0);
});

test("what misses the presents is heard where it lands on the floor", () => {
  const sim = new Sim(seeded(1));
  sim.fit(LEFT, RIGHT, 6.6);
  sim.dress();
  for (let i = 0; i < 360; i++) sim.step();
  sim.takeEvents();
  sim.undress();
  for (let i = 0; i < 10 * 120; i++) sim.step();
  const falls = sim.takeEvents().flatMap((event) => (event.type === "hit" && event.floorAt !== null ? [event] : []));
  expect(falls.length).toBeGreaterThan(5);
  expect(Math.max(...falls.map(({ strength }) => strength))).toBeGreaterThan(0.5);
  for (const { floorAt } of falls) expect(Math.abs(floorAt!)).toBeLessThan(7);
});
