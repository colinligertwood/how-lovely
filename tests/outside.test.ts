import { expect, test } from "vitest";
import { Sleigh } from "../src/sleigh";
import { Wind } from "../src/wind";
import { CARDS, ROOM, cardAt } from "../src/layout";
import { seeded } from "./helpers";

test("the wind is a light breeze, with gusts that cross the window and die down", () => {
  const wind = new Wind(seeded(1));
  let [gusts, isGusting, calm] = [0, false, 0];
  for (let i = 0; i < 300 * 60; i++) {
    wind.step(1 / 60);
    const gust = wind.gusting(0);
    expect(wind.speed(0)).toBeGreaterThan(0);
    expect(gust).toBeLessThanOrEqual(1);
    if (gust > 0.3 && !isGusting) {
      gusts += 1;
      expect(wind.gusting(5)).toBeLessThan(gust);
    }
    isGusting = gust > 0.3;
    if (gust === 0) calm += 1 / 60;
  }
  expect(gusts).toBeGreaterThan(6);
  expect(gusts).toBeLessThan(30);
  expect(calm).toBeGreaterThan(120);
});

test("the sleigh crosses now and then after dark, and never by day", () => {
  const sleigh = new Sleigh(seeded(2));
  const flights = (seconds: number, dark: number) => {
    let [count, wasFlying] = [0, sleigh.flight !== null];
    for (let i = 0; i < seconds * 10; i++) {
      sleigh.step(0.1, dark);
      const isFlying = sleigh.flight !== null;
      if (isFlying && !wasFlying) count += 1;
      wasFlying = isFlying;
    }
    return count;
  };
  expect(flights(1000, 0)).toBe(0);
  expect(flights(50, 1)).toBe(1);
  expect(flights(20, 0)).toBe(0);
  expect(sleigh.flight).toBeNull();
  const later = flights(1000, 1);
  expect(later).toBeGreaterThanOrEqual(3);
  expect(later).toBeLessThanOrEqual(8);
});

test("the sleigh and the wind come when they're called", () => {
  const sleigh = new Sleigh(seeded(3));
  sleigh.call();
  expect(sleigh.flight?.part).toBe(0);
  for (let i = 0; i < 12 * 10; i++) sleigh.step(0.1, 0);
  expect(sleigh.flight).toBeNull();
  const wind = new Wind(seeded(3));
  wind.blow();
  for (let i = 0; i < 2 * 60; i++) wind.step(1 / 60);
  expect(wind.gusting(0)).toBeCloseTo(1, 5);
});

test("each card can be tapped, and the smallest room shows the first three", () => {
  for (const { card, x, y } of CARDS) expect(cardAt({ x, y: y - 0.18 })).toBe(card);
  expect(cardAt({ x: 0, y: 5.3 })).toBeNull();
  for (const { x } of CARDS.slice(0, 3)) expect(x).toBeGreaterThan(ROOM.left + 0.05);
});
