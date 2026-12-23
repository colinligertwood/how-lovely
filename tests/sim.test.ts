import { describe, expect, test } from "vitest";
import { LEAST_HEIGHT, LIMBS, PIECES, SOFT_FROM, VIEW_WIDTH } from "../src/layout";
import { Sim, STEP, type SimEvent } from "../src/sim";

/** Repeatable random numbers from 0 to 1. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Moves the simulation on, and returns the kinds of events that happened. */
function run(sim: Sim, seconds: number): SimEvent["type"][] {
  for (let i = 0; i < seconds / STEP; i++) sim.step();
  return sim.takeEvents().map((event) => event.type);
}

function started(seed = 1, height = LEAST_HEIGHT) {
  const sim = new Sim(seeded(seed));
  sim.fit(VIEW_WIDTH / 2, height);
  run(sim, 2);
  return sim;
}

const index = (kind: string) => PIECES.findIndex((plan) => plan.kind === kind);
const BELL = index("bell");
const LIGHTS = index("lights");
const STAR = index("star");
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const MISCHIEF = ["drop", "slide", "hop", "shiver"];

/** Hangs everything at once, on firm wood. */
function hangAll(sim: Sim) {
  sim.pieces.forEach((piece, i) => {
    if (piece.plan.kind === "star") sim.top(piece);
    else sim.hang(piece, sim.limbs[i % sim.limbs.length]!, 0.25 + (i % 3) * 0.2);
  });
}

describe("the limbs", () => {
  test("dip a little under a heavy ornament, and no more than a little", () => {
    const sim = started();
    const limb = sim.limbs[0]!;
    const before = limb.body.getAngle();
    sim.hang(sim.pieces[BELL]!, limb, 0.75);
    run(sim, 4);
    const dip = before - limb.body.getAngle();
    expect(dip).toBeGreaterThan(0.02);
    expect(dip).toBeLessThan(0.11);
  });

  test("never bend far, however much they hold", () => {
    const sim = started();
    const rest = sim.limbs.map(({ body }) => body.getAngle());
    for (const piece of sim.pieces.slice(0, 6)) sim.hang(piece, sim.limbs[0]!, 0.7);
    for (let i = 0; i < 10 / STEP; i++) {
      sim.step();
      sim.limbs.forEach(({ body }, limb) => expect(Math.abs(body.getAngle() - rest[limb]!)).toBeLessThan(0.12));
    }
  });
});

describe("mischief", () => {
  test("leaves the first few ornaments alone", () => {
    for (const seed of SEEDS) {
      const sim = started(seed);
      for (let i = 0; i < 4; i++) {
        sim.hang(sim.pieces[i]!, sim.limbs[i]!, 0.5);
        expect(run(sim, 3)).not.toEqual(expect.arrayContaining([expect.stringMatching(MISCHIEF.join("|"))]));
      }
      expect(sim.hungCount).toBe(4);
    }
  });

  test.each(SEEDS)("always comes of using the soft end of a limb (seed %i)", (seed) => {
    const sim = started(seed);
    sim.hang(sim.pieces[0]!, sim.limbs[2]!, 0.4);
    run(sim, 1);
    sim.hang(sim.pieces[1]!, sim.limbs[1]!, (SOFT_FROM + 1) / 2);
    const events = run(sim, 8);
    expect(events.some((type) => MISCHIEF.includes(type))).toBe(true);
    expect(sim.hungCount).toBeGreaterThanOrEqual(1);
  });

  test.each(SEEDS)("costs at most one ornament at a time (seed %i)", (seed) => {
    const random = seeded(seed * 31);
    const sim = started(seed);
    let count = 0;
    for (const piece of sim.pieces.slice(0, 18)) {
      sim.hang(piece, sim.limbs[Math.floor(random() * LIMBS.length)]!, 0.2 + random() * 0.75);
      run(sim, 6);
      expect(sim.hungCount).toBeGreaterThanOrEqual(count);
      count = sim.hungCount;
    }
    expect(count).toBeGreaterThan(8);
  });

  test("leaves an arrangement alone while nothing is being hung", () => {
    const sim = started();
    for (let i = 0; i < 15; i++) sim.hang(sim.pieces[i]!, sim.limbs[i]!, 0.5);
    run(sim, 10);
    const count = sim.hungCount;
    expect(run(sim, 120)).toEqual([]);
    expect(sim.hungCount).toBe(count);
  });

  test.each(SEEDS)("lets a finished tree be admired, then takes one ornament back (seed %i)", (seed) => {
    const sim = started(seed);
    hangAll(sim);
    expect(sim.isFull).toBe(true);
    expect(run(sim, 8)).toContain("full");
    expect(sim.isFull).toBe(true);
    run(sim, 6);
    expect(sim.hungCount).toBe(sim.pieces.length - 1);
  });

  test.each([LEAST_HEIGHT, 11])("keeps every ornament on screen (height %d)", (height) => {
    const sim = started(5, height);
    for (let round = 0; round < 60; round++) {
      const piece = sim.pieces[round % sim.pieces.length]!;
      const limb = sim.limbs[(round * 7) % LIMBS.length]!;
      if (!sim.isHung(piece)) sim.hang(piece, limb, Math.min(0.9, 3.9 / limb.plan.length));
      run(sim, 3);
    }
    for (const { x, y } of sim.pieces.flatMap(({ bodies }) => bodies.map((body) => body.getPosition()))) {
      expect(Math.abs(x)).toBeLessThan(VIEW_WIDTH / 2);
      expect(y).toBeGreaterThan(-0.1);
      expect(y).toBeLessThan(height);
    }
  });
});

describe("holding", () => {
  test("hangs an ornament exactly where it's let go", () => {
    const sim = started();
    const piece = sim.pieces[0]!;
    const body = piece.bodies[0]!;
    expect(sim.grab(1, body.getPosition(), 0.2)).toBe(true);
    sim.move(1, { x: -1.3, y: 2.9 });
    run(sim, 1);
    sim.release(1);
    run(sim, 3);
    expect(sim.isHung(piece)).toBe(true);
    const hook = body.getWorldPoint(piece.hook);
    expect(hook.x).toBeCloseTo(-1.3, 1);
    expect(Math.abs(hook.y - 3.1)).toBeLessThan(0.12);
  });

  test.each([LEAST_HEIGHT, 8, 11])("finds somewhere to hang all over the tree (height %d)", (height) => {
    const sim = started(1, height);
    sim.grab(1, sim.pieces[0]!.bodies[0]!.getPosition(), 0);
    for (let y = 0.5; y < sim.treeTop - 0.5; y += 0.1) {
      sim.move(1, { x: 0.3, y });
      expect(sim.spots(), `at height ${y.toFixed(1)}`).toHaveLength(1);
    }
  });

  test("drops an ornament that's let go away from the tree", () => {
    const sim = started();
    const piece = sim.pieces[0]!;
    sim.grab(1, piece.bodies[0]!.getPosition(), 0.2);
    sim.move(1, { x: 3.9, y: 5.2 });
    run(sim, 1);
    sim.release(1);
    run(sim, 6);
    expect(sim.isHung(piece)).toBe(false);
    expect(piece.bodies[0]!.getPosition().y).toBeLessThan(2);
  });

  test("puts the star on top, upright", () => {
    const sim = started();
    const star = sim.pieces[STAR]!;
    sim.grab(1, star.bodies[0]!.getPosition(), 0.2);
    sim.move(1, { x: 0.1, y: sim.treeTop + 0.3 });
    run(sim, 1);
    sim.release(1);
    run(sim, 3);
    expect(sim.isHung(star)).toBe(true);
    expect(star.bodies[0]!.getPosition().y).toBeGreaterThan(sim.treeTop + 0.1);
    expect(Math.abs(star.bodies[0]!.getAngle())).toBeLessThan(0.1);
  });

  test("hooks a string of lights in two places as one ornament", () => {
    const sim = started();
    const lights = sim.pieces[LIGHTS]!;
    sim.hang(lights, sim.limbs[5]!, 0.6);
    run(sim, 2);
    sim.grab(1, lights.bodies.at(-1)!.getPosition(), 0);
    sim.move(1, { x: 0.8, y: 3.2 });
    run(sim, 1);
    sim.release(1);
    run(sim, 2);
    expect(sim.hungCount).toBe(1);
  });

  test("puts an ornament back in a crate rather than on the limb behind it", () => {
    const sim = started();
    const piece = sim.pieces[0]!;
    sim.grab(1, piece.bodies[0]!.getPosition(), 0);
    sim.move(1, { x: 2.8, y: 0.8 });
    expect(sim.spots()).toEqual([]);
  });
});

test("turning the screen keeps every ornament on its limb", () => {
  const sim = started();
  sim.pieces.forEach((piece, i) => {
    if (piece.plan.kind === "star") sim.top(piece);
    else if (i > 0) sim.hang(piece, sim.limbs[i % sim.limbs.length]!, 0.25 + (i % 3) * 0.2);
  });
  run(sim, 6);
  const hung = sim.pieces.filter((piece) => sim.isHung(piece));
  const { limbs } = sim;
  for (const height of [11, LEAST_HEIGHT, 8]) {
    const before = limbs.map(({ body }) => body.getPosition().y);
    sim.fit(VIEW_WIDTH / 2, height);
    expect(limbs.map(({ body }) => body.getPosition().y)).not.toEqual(before);
    run(sim, 3);
    expect(sim.pieces.filter((piece) => sim.isHung(piece))).toEqual(hung);
    const star = sim.pieces[STAR]!;
    if (sim.isHung(star)) expect(star.bodies[0]!.getPosition().y).toBeCloseTo(sim.treeTop + star.plan.radius * 0.75, 1);
  }
});
