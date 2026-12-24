import { describe, expect, test } from "vitest";
import { LEAST_HEIGHT } from "../src/layout";
import { Sim } from "../src/sim";
import { LEFT, RIGHT, run, seeded } from "./helpers";

const PHONE = { right: 2.05, height: 7.9 };
const WIDE = { right: RIGHT, height: LEAST_HEIGHT };

function dressed(seed: number, { right, height } = WIDE) {
  const sim = new Sim(seeded(seed));
  sim.fit(LEFT, right, height);
  sim.dress();
  run(sim, 3);
  return sim;
}

describe.each([["wide screen", WIDE], ["phone", PHONE]] as const)("the opening on a %s", (_, room) => {
  test.each([1, 2, 3])("shows everything on the tree, for as long as it's looked at (seed %i)", (seed) => {
    const sim = dressed(seed, room);
    expect(sim.isFull).toBe(true);
    expect(run(sim, 15).filter((type) => type !== "shake")).toEqual([]);
    expect(sim.isFull).toBe(true);
    for (const { bodies } of sim.pieces) {
      for (const body of bodies) expect(body.getPosition().x).toBeLessThan(room.right);
    }
  });

  test.each([1, 2, 3])("ends with everything on the floor, and the tree ready to decorate (seed %i)", (seed) => {
    const sim = dressed(seed, room);
    sim.undress();
    run(sim, 1);
    expect(sim.hungCount).toBe(sim.pieces.length - 1);
    run(sim, 11);
    expect(sim.hungCount).toBe(0);
    for (const { bodies, plan } of sim.pieces) {
      const { x, y } = bodies[0]!.getPosition();
      expect(y, plan.kind).toBeLessThan(2.2);
      expect(x).toBeGreaterThan(LEFT);
      expect(x).toBeLessThan(room.right);
    }
  });
});

test("the star is the last to fall", () => {
  const sim = dressed(4);
  const star = sim.pieces.find(({ plan }) => plan.kind === "star")!;
  sim.undress();
  while (sim.hungCount > 1) sim.step();
  expect(sim.isHung(star)).toBe(true);
});

test("an ornament that's held doesn't fall", () => {
  const sim = dressed(5);
  const piece = sim.pieces[0]!;
  sim.grab(1, piece.bodies[0]!.getPosition(), 0.2);
  sim.undress();
  run(sim, 10);
  expect(sim.isHeld(piece)).toBe(true);
});

test.each([1, 2, 3])("the tree can decorate itself, and is celebrated every time (seed %i)", (seed) => {
  const sim = dressed(seed);
  sim.undress();
  run(sim, 12);
  sim.decorate();
  const events = run(sim, 11);
  expect(sim.isFull).toBe(true);
  expect(events.filter((type) => type === "full")).toHaveLength(1);
  expect(events.filter((type) => type === "drop" || type === "slide" || type === "hop")).toEqual([]);
  // Then it lets one ornament go, and can put it back.
  run(sim, 12);
  expect(sim.isFull).toBe(false);
  sim.decorate();
  expect(run(sim, 6)).toContain("full");
  expect(sim.isFull).toBe(true);
});

test("the tree waits for an ornament that's held before it's finished", () => {
  const sim = dressed(6);
  sim.undress();
  run(sim, 12);
  const piece = sim.pieces[0]!;
  sim.grab(1, piece.bodies[0]!.getPosition(), 0.2);
  sim.move(1, { x: -5, y: 1 });
  sim.decorate();
  run(sim, 10);
  expect(sim.hungCount).toBe(sim.pieces.length - 2);
  sim.release(1);
  expect(run(sim, 6)).toContain("full");
});
