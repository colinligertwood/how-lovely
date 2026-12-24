import { Vec2 } from "planck";
import { describe, expect, test } from "vitest";
import { PRESENTS } from "../src/layout";
import { STEP, type Sim } from "../src/sim";
import { LEFT, RIGHT, run, started } from "./helpers";

describe("the presents", () => {
  /** With the ornaments on the tree, out of the way. */
  const tidy = () => {
    const sim = started();
    sim.dress();
    return sim;
  };
  const middle = (sim: Sim, i: number) => Vec2.clone(sim.presents.all[i]!.body.getPosition());
  const MOO = PRESENTS.findIndex(({ inside }) => inside === "moo");

  test("stay stacked as they start", () => {
    const sim = tidy();
    run(sim, 10);
    sim.presents.all.forEach(({ plan }, i) => {
      if (plan.shape === "stick") return;
      expect(Vec2.distance(middle(sim, i), plan)).toBeLessThan(0.12);
    });
  });

  test("go where they're put, and stay there", () => {
    const sim = tidy();
    sim.grab(1, middle(sim, MOO), 0.6);
    sim.move(1, { x: 0, y: 2 });
    run(sim, 1);
    expect(middle(sim, MOO).y).toBeCloseTo(2, 1);
    sim.release(1);
    run(sim, 4);
    const rest = middle(sim, MOO);
    expect(rest.y).toBeLessThan(1.2);
    run(sim, 20);
    expect(Vec2.distance(middle(sim, MOO), rest)).toBeLessThan(0.01);
  });

  test("land where they're let go, however quickly they're moved", () => {
    const sim = tidy();
    sim.grab(1, middle(sim, MOO), 0);
    sim.move(1, { x: 0, y: 3 });
    sim.release(1);
    expect(middle(sim, MOO).x).toBeCloseTo(0, 1);
  });

  test("land on top of one that's in the way", () => {
    const sim = tidy();
    const below = middle(sim, 0);
    sim.grab(1, middle(sim, MOO), 0);
    sim.move(1, below);
    run(sim, 1);
    sim.release(1);
    expect(middle(sim, MOO).y).toBeGreaterThan(below.y + 0.7);
  });

  test("can't be put past the sides of the room", () => {
    const sim = tidy();
    for (const [x, edge] of [[-9, LEFT], [9, RIGHT - 0.5]] as const) {
      sim.grab(1, middle(sim, MOO), 0);
      sim.move(1, { x, y: 0.5 });
      run(sim, 2);
      expect(middle(sim, MOO).x).toBeGreaterThan(edge);
      expect(middle(sim, MOO).x).toBeLessThan(RIGHT - 0.2);
      sim.release(1);
    }
  });

  test("sound louder the harder they're shaken, and not at all when they're only moved", () => {
    const shaken = (reach: number, seconds: number) => {
      const sim = tidy();
      const { x } = middle(sim, MOO);
      sim.grab(1, { x, y: 0.5 }, 0);
      sim.move(1, { x: 0.5, y: 2 });
      run(sim, 1);
      let strongest = 0;
      for (let i = 0; i < 240; i++) {
        sim.move(1, { x: 0.5 + reach * Math.sin((i * STEP * Math.PI * 2) / seconds), y: 2 });
        sim.step();
        for (const event of sim.takeEvents()) if (event.type === "shake") strongest = Math.max(strongest, event.strength);
      }
      return strongest;
    };
    expect(shaken(0.6, 4)).toBe(0);
    expect(shaken(0.1, 0.3)).toBeGreaterThan(0);
    expect(shaken(0.3, 0.3)).toBeGreaterThan(shaken(0.1, 0.3));
  });
});
