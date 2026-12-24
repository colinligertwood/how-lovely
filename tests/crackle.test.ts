import { expect, test } from "vitest";
import { crackling } from "../src/crackle";

test("the fire crackles, with quiet between the snaps", () => {
  const samples = crackling(8000);
  const loudest = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  const silent = samples.filter((sample) => sample === 0).length;
  expect(samples.every(Number.isFinite)).toBe(true);
  expect(loudest).toBeGreaterThan(0.1);
  expect(silent / samples.length).toBeGreaterThan(0.5);
});
