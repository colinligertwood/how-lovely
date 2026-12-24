import { describe, expect, test } from "vitest";
import { Hearth, MOST_OUT } from "../src/hearth";
import { BASKET, FIRE, isInFire } from "../src/layout";
import { GARLAND, index, run, seeded, started } from "./helpers";

const FLAMES = { x: FIRE.x, y: FIRE.bottom + 0.5 };
const LOGS = { x: BASKET.x, y: BASKET.y + 0.3 };

function wait(hearth: Hearth, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) hearth.step(1 / 60);
  return hearth.takeEvents().map(({ type }) => type);
}

/** Carries a log from the basket to a place, and lets it go. */
function carry(hearth: Hearth, to: { x: number; y: number }) {
  expect(hearth.grab(1, LOGS, 0)).toBe(true);
  hearth.move(1, to);
  wait(hearth, 1);
  hearth.release(1);
  return wait(hearth, 2);
}

describe("the fire", () => {
  test("sends up sparks when it's poked, and only there", () => {
    const hearth = new Hearth(seeded(1));
    expect(hearth.poke({ x: 0, y: 2 })).toBe(false);
    expect(hearth.poke(FLAMES)).toBe(true);
    expect(hearth.sparks.length).toBeGreaterThan(10);
    expect(wait(hearth, 4)).toEqual(["poke"]);
    expect(hearth.sparks).toEqual([]);
    expect(hearth.heat).toBe(0);
  });

  test("burns hotter with each log, then settles back", () => {
    const hearth = new Hearth(seeded(2));
    let before = 0;
    for (let i = 0; i < 3; i++) {
      expect(carry(hearth, FLAMES)).toEqual(["feed"]);
      wait(hearth, 5);
      expect(hearth.heat).toBeGreaterThan(before + 0.1);
      before = hearth.heat;
    }
    expect(before).toBeGreaterThan(0.95);
    wait(hearth, 240);
    expect(hearth.logs).toEqual([]);
    expect(hearth.heat).toBeLessThan(0.02);
  });

  test("is drawn up by a gust over the chimney, then settles back", () => {
    const [hearth, calm] = [new Hearth(seeded(6)), new Hearth(seeded(6))];
    for (let i = 0; i < 3 * 60; i++) {
      hearth.step(1 / 60, 1);
      calm.step(1 / 60);
    }
    expect(hearth.draft).toBeGreaterThan(0.6);
    expect(hearth.draft).toBeLessThanOrEqual(1);
    expect(hearth.sparks.length).toBeGreaterThan(3);
    expect(hearth.time).toBeGreaterThan(calm.time * 1.3);
    expect(calm.sparks).toEqual([]);
    wait(hearth, 4);
    expect(hearth.draft).toBe(0);
    expect(hearth.sparks).toEqual([]);
  });

  test("has room for more logs than fit on the pile", () => {
    const hearth = new Hearth(seeded(3));
    for (let i = 0; i < 7; i++) carry(hearth, FLAMES);
    expect(hearth.logs.map(({ place }) => place).sort()).toEqual([0, 1, 2]);
    expect(hearth.heat).toBeLessThanOrEqual(1);
  });

  test("a log let go anywhere else goes back to the basket", () => {
    const hearth = new Hearth(seeded(4));
    expect(carry(hearth, { x: 0, y: 1 })).toEqual(["basket"]);
    expect(hearth.sticks).toEqual([]);
    expect(hearth.logs).toEqual([]);
  });

  test("only so many logs are out at once", () => {
    const hearth = new Hearth(seeded(5));
    for (let id = 0; id < MOST_OUT; id++) expect(hearth.grab(id, LOGS, 0)).toBe(true);
    expect(hearth.grab(MOST_OUT, LOGS, 0)).toBe(false);
  });
});

test.each([["bauble", index("bauble")], ["star", index("star")], ["garland", GARLAND]])("the fire spits out a %s", (_, which) => {
  const sim = started(which + 1);
  const piece = sim.pieces[which]!;
  const body = piece.bodies[0]!;
  sim.grab(1, body.getPosition(), 0);
  expect(sim.isHeld(piece)).toBe(true);
  sim.move(1, { x: FIRE.x, y: FIRE.bottom + 0.8 });
  run(sim, 2);
  expect(isInFire(body.getPosition())).toBe(true);
  sim.release(1);
  const events = run(sim, 0.8);
  expect(events).toContain("gulp");
  expect(events).not.toContain("spit");
  expect(sim.depth(piece, body)).toBe(1);
  expect(run(sim, 5)).toContain("spit");
  expect(sim.depth(piece, body)).toBe(0);
  for (const { x, y } of piece.bodies.map((one) => one.getPosition())) {
    expect(y).toBeLessThan(1);
    expect(Math.abs(x - FIRE.x)).toBeLessThan(5);
  }
});
