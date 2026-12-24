import { GLOBE } from "./layout";
import { between } from "./random";

const FLAKES = 44;
/** How fast a touch throws the flakes up, and how fast each sinks again, in metres a second. */
const THROWN = [0.08, 0.5] as const;
const SINKS = [0.012, 0.03] as const;
/** How quickly the water slows a flake that's been thrown up, and how quickly it stops turning itself. */
const DRAG = 2.4;
const SLOWS = 0.45;
/** How fast a touch turns the water, and the fastest that it turns, in radians a second. */
const TURN = 3.2;
const FASTEST = 6;
/** How far from the globe a touch can be, in metres. */
const REACH = 0.11;
/** The mound of snow on the globe's floor: how far its middle is below the globe's, and half its width and height. */
export const MOUND = { below: 0.11, wide: 0.14, high: 0.06 };

interface Flake {
  /** Where it is around the globe, in radians: it's nearest at a quarter turn. */
  around: number;
  /** How far out it is, from 0 in the middle to 1 at the glass. */
  out: number;
  /** How far above the middle of the globe it is, and how fast it's rising. */
  up: number;
  rise: number;
  sinks: number;
}

/** The snow globe on the bookcase. A touch swirls its snow, which then sinks back to the floor. */
export class SnowGlobe {
  private readonly flakes: Flake[];
  private turning = 0;

  constructor(private readonly random: () => number = Math.random) {
    this.flakes = Array.from({ length: FLAKES }, () => ({
      around: between(random, 0, Math.PI * 2),
      out: Math.sqrt(random()) * 0.95,
      up: -MOUND.below,
      rise: 0,
      sinks: between(random, ...SINKS),
    }));
  }

  /** Swirls the snow, if a point is on the globe. Returns whether it is. */
  touch({ x, y }: { x: number; y: number }): boolean {
    if (Math.hypot(x - GLOBE.x, y - GLOBE.y) > GLOBE.radius + REACH) return false;
    const turn = x < GLOBE.x ? TURN : -TURN;
    this.turning = Math.min(Math.max(this.turning + turn, -FASTEST), FASTEST);
    for (const flake of this.flakes) flake.rise = between(this.random, ...THROWN);
    return true;
  }

  step(seconds: number) {
    this.turning *= Math.exp(-seconds * SLOWS);
    for (const flake of this.flakes) {
      flake.rise += (-flake.sinks - flake.rise) * (1 - Math.exp(-seconds * DRAG));
      flake.up = Math.min(flake.up + flake.rise * seconds, GLOBE.radius * 0.88);
      const floor = this.floor(flake);
      if (flake.up > floor) flake.around += this.turning * (1.3 - 0.6 * flake.out) * seconds;
      else flake.up = floor;
    }
  }

  /** Where each flake is, from the middle of the globe, and how near it is, from 0 at the back to 1 at the front. */
  get snow(): { x: number; y: number; near: number }[] {
    return this.flakes.map((flake) => ({ x: across(flake), y: flake.up, near: 0.5 + 0.5 * Math.sin(flake.around) }));
  }

  /** The height of the snow on the floor under a flake. */
  private floor(flake: Flake): number {
    return -MOUND.below + MOUND.high * Math.sqrt(Math.max(1 - (across(flake) / MOUND.wide) ** 2, 0)) * (0.55 - 0.45 * Math.sin(flake.around));
  }
}

function across({ around, out, up }: Flake): number {
  return Math.cos(around) * out * Math.sqrt(Math.max((GLOBE.radius * 0.94) ** 2 - up ** 2, 0));
}
