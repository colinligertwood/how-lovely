import { LEAST_HEIGHT, PIECES, TRUNK_ACROSS, VIEW_WIDTH } from "../src/layout";
import { Sim, STEP, type SimEvent } from "../src/sim";

/** Repeatable random numbers from 0 to 1. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LEFT = -VIEW_WIDTH * TRUNK_ACROSS;
export const RIGHT = VIEW_WIDTH * (1 - TRUNK_ACROSS);

/** Moves the simulation on, and returns the kinds of events that happened. */
export function run(sim: Sim, seconds: number): SimEvent["type"][] {
  for (let i = 0; i < seconds / STEP; i++) sim.step();
  return sim.takeEvents().map((event) => event.type);
}

export function started(seed = 1, height = LEAST_HEIGHT) {
  const sim = new Sim(seeded(seed));
  sim.fit(LEFT, RIGHT, height);
  run(sim, 2);
  return sim;
}

export const index = (kind: string) => PIECES.findIndex((plan) => plan.kind === kind);
export const BELL = index("bell");
export const GARLAND = index("garland");
export const STAR = index("star");
export const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
export const MISCHIEF = ["drop", "slide", "hop", "shiver"];

/** Hangs everything at once, on firm wood. */
export function hangAll(sim: Sim) {
  sim.pieces.forEach((piece, i) => {
    if (piece.plan.kind === "star") sim.top(piece);
    else sim.hang(piece, sim.limbs[i % sim.limbs.length]!, 0.25 + (i % 3) * 0.2);
  });
}
