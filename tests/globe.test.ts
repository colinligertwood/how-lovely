import { expect, test } from "vitest";
import { SnowGlobe } from "../src/globe";
import { GLOBE } from "../src/layout";
import { seeded } from "./helpers";

test("a touch swirls the snow in the globe, which stays inside the glass and sinks again", () => {
  const globe = new SnowGlobe(seeded(1));
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      globe.step(1 / 60);
      for (const { x, y } of globe.snow) expect(Math.hypot(x, y)).toBeLessThan(GLOBE.radius);
    }
    return globe.snow;
  };
  const high = (snow: { y: number }[]) => snow.filter(({ y }) => y > -0.04).length;
  const still = wait(1);
  expect(high(still)).toBe(0);
  expect(wait(1)).toEqual(still);

  expect(globe.touch({ x: GLOBE.x + 1, y: GLOBE.y })).toBe(false);
  expect(wait(1)).toEqual(still);
  expect(globe.touch(GLOBE)).toBe(true);
  expect(high(wait(1))).toBeGreaterThan(still.length / 2);
  const settled = wait(25);
  expect(high(settled)).toBe(0);
  expect(wait(1)).toEqual(settled);
});
