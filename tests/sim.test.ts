import { Vec2 } from "planck";
import { describe, expect, test } from "vitest";
import { LEAST_HEIGHT, RACK } from "../src/layout";
import { Lights, along } from "../src/lights";
import { STEP, type Sim } from "../src/sim";
import { BELL, GARLAND, LEFT, RIGHT, STAR, index, run, seeded, started } from "./helpers";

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

describe("the odd ones", () => {
  const holdAt = (sim: Sim, kind: string, x: number, y: number) => {
    const piece = sim.pieces[index(kind)]!;
    sim.grab(1, piece.bodies[0]!.getPosition(), 0);
    sim.move(1, { x, y });
    run(sim, 1);
    sim.release(1);
    return piece;
  };

  test("a bird sits upright on its limb", () => {
    const sim = started();
    const bird = holdAt(sim, "bird", 1.2, 2.3);
    run(sim, 3);
    expect(sim.isHung(bird)).toBe(true);
    expect(Math.abs(bird.bodies[0]!.getAngle())).toBeLessThan(0.15);
  });

  test("a candy cane hooks on to an ornament, and falls when that's taken away", () => {
    const sim = started();
    const ball = sim.pieces[0]!;
    sim.hang(ball, sim.limbs[3]!, 0.5);
    run(sim, 3);
    const { x, y } = ball.bodies[0]!.getPosition();
    const cane = holdAt(sim, "cane", x, y);
    run(sim, 1);
    expect(sim.hungCount).toBe(2);
    expect(cane.bodies[0]!.getPosition().y).toBeLessThan(y);
    sim.grab(1, ball.bodies[0]!.getPosition(), 0);
    expect(sim.isHung(cane)).toBe(false);
  });

  test("a tapped spinner twirls where it hangs, and stops facing front", () => {
    const sim = started();
    const spinner = sim.pieces[index("spinner")]!;
    sim.hang(spinner, sim.limbs[3]!, 0.5);
    run(sim, 3);
    const hook = () => Vec2.clone(spinner.bodies[0]!.getWorldPoint(spinner.hook));
    const before = hook();
    sim.grab(1, spinner.bodies[0]!.getPosition(), 0.6);
    run(sim, 0.1);
    sim.release(1);
    expect(sim.takeEvents().map(({ type }) => type)).toContain("twirl");
    expect(spinner.twirl).toBeGreaterThan(0);
    run(sim, 10);
    expect(spinner.turn).toBe(0);
    expect(Vec2.distance(hook(), before)).toBeLessThan(0.05);
  });

  test("an icicle can hang on the soft end of a limb", () => {
    const sim = started();
    const icicle = sim.pieces[index("icicle")]!;
    sim.hang(icicle, sim.limbs[0]!, 0.88);
    run(sim, 8);
    expect(sim.isHung(icicle)).toBe(true);
  });

  test("the hooks under the mantel hold ornaments that aren't on the tree", () => {
    const sim = started();
    const free = RACK.xs[0]!;
    sim.grab(1, { x: free, y: RACK.y - 0.25 }, 0);
    sim.move(1, { x: 0.5, y: 3 });
    run(sim, 1);
    sim.release(1);
    run(sim, 1);
    const ball = holdAt(sim, "bauble", free, RACK.y);
    run(sim, 3);
    expect(sim.isHung(ball)).toBe(false);
    expect(ball.bodies[0]!.getPosition().y).toBeGreaterThan(2.7);
  });
});

test("the lights stay as they are when the screen's height hardly changes", () => {
  const sim = started();
  const lights = new Lights(sim.limbs, seeded(3));
  lights.fit(LEAST_HEIGHT);
  const { strings } = lights;
  lights.fit(LEAST_HEIGHT + 0.05);
  expect(lights.strings).toBe(strings);
  lights.fit(11);
  expect(lights.strings.length).toBeGreaterThan(strings.length);
});

test("the bulbs twinkle, each in its own time, and never look as if they're out", () => {
  const lights = new Lights(started().limbs, seeded(3));
  lights.fit(LEAST_HEIGHT);
  const bulbs = lights.strings.flatMap((string) => string.bulbs);
  const seen = bulbs.map(() => ({ least: 1, most: 1 }));
  for (let i = 0; i < 29 * 10; i++) {
    lights.step(1 / 10);
    for (const bulb of bulbs) bulb.lit = true;
    const bright = bulbs.map((bulb) => lights.brightness(bulb));
    expect(bright.filter((value) => value !== 1).length).toBeLessThan(bulbs.length / 3);
    bright.forEach((value, j) => (seen[j] = { least: Math.min(seen[j]!.least, value), most: Math.max(seen[j]!.most, value) }));
  }
  for (const { least, most } of seen) {
    expect(least).toBeGreaterThan(0.4);
    expect(least).toBeLessThan(0.6);
    expect(most).toBeGreaterThan(1.4);
  }
  bulbs[0]!.lit = false;
  expect(lights.brightness(bulbs[0]!)).toBe(0);
});

test("a bulb that goes out is lit again by a tap", () => {
  const sim = started();
  const lights = new Lights(sim.limbs, seeded(3));
  lights.fit(LEAST_HEIGHT);
  for (let i = 0; i < 120; i++) lights.step(1);
  const string = lights.strings.find(({ bulbs }) => bulbs.some((bulb) => !bulb.lit))!;
  const bulb = string.bulbs.find(({ lit }) => !lit)!;
  expect(lights.tap({ x: -4, y: 5 })).toBe(false);
  expect(lights.tap(along(string, bulb.along))).toBe(true);
  expect(bulb.lit).toBe(true);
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
    for (let y = 1.1; y < sim.treeTop - 0.5; y += 0.1) {
      sim.move(1, { x: 0.3, y });
      expect(sim.spots(), `at height ${y.toFixed(1)}`).toHaveLength(1);
    }
  });

  test("drops an ornament that's let go away from the tree", () => {
    const sim = started();
    const piece = sim.pieces[0]!;
    sim.grab(1, piece.bodies[0]!.getPosition(), 0.2);
    sim.move(1, { x: 2.5, y: 5.2 });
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

  test("hooks a garland in two places as one ornament", () => {
    const sim = started();
    const garland = sim.pieces[GARLAND]!;
    sim.hang(garland, sim.limbs[5]!, 0.6);
    run(sim, 2);
    sim.grab(1, garland.bodies.at(-1)!.getPosition(), 0);
    sim.move(1, { x: 0.8, y: 3.2 });
    run(sim, 1);
    sim.release(1);
    run(sim, 2);
    expect(sim.hungCount).toBe(1);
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
    sim.fit(LEFT, RIGHT, height);
    expect(limbs.map(({ body }) => body.getPosition().y)).not.toEqual(before);
    run(sim, 3);
    expect(sim.pieces.filter((piece) => sim.isHung(piece))).toEqual(hung);
    const star = sim.pieces[STAR]!;
    if (sim.isHung(star)) expect(star.bodies[0]!.getPosition().y).toBeCloseTo(sim.treeTop + star.plan.radius * 0.75, 1);
  }
});
