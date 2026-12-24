import { describe, expect, test } from "vitest";
import { LEAST_HEIGHT, LIMBS, SOFT_FROM } from "../src/layout";
import { LEFT, MISCHIEF, RIGHT, SEEDS, hangAll, index, run, seeded, started } from "./helpers";

// Each of these simulates up to a few minutes of play, which takes a slow computer several seconds.
describe("mischief", { timeout: 20_000 }, () => {
  test.each(SEEDS)("leaves the first few ornaments alone (seed %i)", (seed) => {
    const sim = started(seed);
    for (let i = 0; i < 4; i++) {
      sim.hang(sim.pieces[i]!, sim.limbs[i]!, 0.5);
      expect(run(sim, 3)).not.toEqual(expect.arrayContaining([expect.stringMatching(MISCHIEF.join("|"))]));
    }
    expect(sim.hungCount).toBe(4);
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

  test.each(SEEDS)("never drops an ornament with a candy cane hooked on it (seed %i)", (seed) => {
    const sim = started(seed);
    const cane = sim.pieces[index("cane")]!;
    const [host, ...others] = sim.pieces.filter(({ plan }) => plan.kind === "bauble" || plan.kind === "drop");
    sim.hang(host!, sim.limbs[3]!, 0.5);
    run(sim, 2);
    const { x, y } = host!.bodies[0]!.getPosition();
    sim.grab(1, cane.bodies[0]!.getPosition(), 0);
    sim.move(1, { x, y });
    run(sim, 1);
    sim.release(1);
    others.forEach((piece, i) => {
      const count = sim.hungCount;
      sim.hang(piece, sim.limbs[(i * 2) % 7]!, 0.35);
      run(sim, 4);
      expect(sim.hungCount).toBeGreaterThanOrEqual(count);
    });
  });

  test("leaves an arrangement alone while nothing is being hung", () => {
    const sim = started();
    for (let i = 0; i < 15; i++) sim.hang(sim.pieces[i]!, sim.limbs[i]!, 0.5);
    run(sim, 10);
    const count = sim.hungCount;
    // A present may stir by itself.
    expect(run(sim, 120).filter((type) => type !== "shake")).toEqual([]);
    expect(sim.hungCount).toBe(count);
  });

  test.each(SEEDS)("lets a finished tree be admired, then takes one ornament back (seed %i)", (seed) => {
    const sim = started(seed);
    hangAll(sim);
    expect(sim.isFull).toBe(true);
    expect(run(sim, 8)).toContain("full");
    expect(sim.isFull).toBe(true);
    run(sim, 11);
    expect(sim.hungCount).toBe(sim.pieces.length - 1);
    const fallen = sim.pieces.find((piece) => !sim.isHung(piece))!;
    if (fallen.plan.kind === "star") sim.top(fallen);
    else sim.hang(fallen, sim.limbs[0]!, 0.3);
    expect(sim.isFull).toBe(true);
    expect(run(sim, 8)).not.toContain("full");
  });

  test.each(SEEDS)("carries on when a full tree is rearranged (seed %i)", (seed) => {
    const sim = started(seed);
    hangAll(sim);
    run(sim, 17);
    const fallen = sim.pieces.find((piece) => !sim.isHung(piece))!;
    if (fallen.plan.kind === "star") sim.top(fallen);
    else sim.hang(fallen, sim.limbs[0]!, 0.3);
    expect(sim.isFull).toBe(true);
    const events: string[] = [];
    // This is sooner than a finished tree lets an ornament go by itself.
    for (let i = 0; i < 6; i++) {
      sim.hang(sim.pieces[i]!, sim.limbs[i * 2]!, 0.5);
      events.push(...run(sim, 2));
    }
    expect(events.some((type) => MISCHIEF.includes(type))).toBe(true);
  });

  test.each([LEAST_HEIGHT, 11])("keeps every ornament on screen (height %d)", (height) => {
    const sim = started(5, height);
    for (let round = 0; round < 60; round++) {
      const piece = sim.pieces[round % sim.pieces.length]!;
      const limb = sim.limbs[(round * 7) % LIMBS.length]!;
      if (!sim.isHung(piece)) sim.hang(piece, limb, Math.min(0.9, 2.5 / limb.plan.length));
      run(sim, 3);
    }
    for (const { x, y } of sim.pieces.flatMap(({ bodies }) => bodies.map((body) => body.getPosition()))) {
      expect(x).toBeGreaterThan(LEFT);
      expect(x).toBeLessThan(RIGHT);
      expect(y).toBeGreaterThan(-0.1);
      expect(y).toBeLessThan(height);
    }
  });
});
