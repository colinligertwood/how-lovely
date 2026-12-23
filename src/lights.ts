import { LIMBS, limbRange } from "./layout";
import type { Limb } from "./sim";

const COLORS = [0xe5281f, 0xffb21f, 0x2a63e0, 0x1fa04c, 0xff6f1c];
const BULB_GAP = 0.26;
const MOST_OUT = 3;
const TAP_REACH = 0.28;

interface Point {
  x: number;
  y: number;
}

/** A place on a limb, as a fraction of its length. */
interface Pin {
  limb: Limb;
  at: number;
}

export interface Bulb {
  color: number;
  /** Where it is along its string, from 0 to 1. */
  along: number;
  /** Which way it points, in radians. */
  angle: number;
  lit: boolean;
}

interface LightString {
  from: Pin;
  to: Pin;
  sag: number;
  bulbs: Bulb[];
}

/** The strings of lights that are always on the tree. Now and then a bulb goes out, and a tap lights it. */
export class Lights {
  strings: LightString[] = [];
  private nextOut: number;
  private time = 0;

  constructor(
    private readonly limbs: Limb[],
    private readonly random: () => number = Math.random,
  ) {
    this.nextOut = this.wait();
  }

  /** Strings the lights for a tree that fills a height, unless it already has as many strings as it needs. */
  fit(height: number) {
    const count = Math.round(4 + limbRange(height) * 1.2);
    if (count === this.strings.length) return;
    this.strings = Array.from({ length: count }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const from = this.pin(side, i / count);
      const to = this.pin(-side, (i + 0.6) / count);
      const sag = 0.25 + this.random() * 0.3;
      const [a, b] = [place(from), place(to)];
      const bulbs = Math.max(3, Math.round((Math.hypot(b.x - a.x, b.y - a.y) + sag * 0.5) / BULB_GAP));
      return {
        from,
        to,
        sag,
        bulbs: Array.from({ length: bulbs }, (_, j) => ({
          color: COLORS[(i * 2 + j) % COLORS.length]!,
          along: (j + 0.5 + (this.random() - 0.5) * 0.45) / bulbs,
          angle: (this.random() - 0.5) * 2.2,
          lit: true,
        })),
      };
    });
  }

  step(seconds: number) {
    this.time += seconds;
    if (this.time < this.nextOut) return;
    this.nextOut = this.time + this.wait();
    const bulbs = this.strings.flatMap((string) => string.bulbs);
    if (bulbs.filter((bulb) => !bulb.lit).length >= MOST_OUT) return;
    const bulb = bulbs[Math.floor(this.random() * bulbs.length)];
    if (bulb) bulb.lit = false;
  }

  /** Lights a bulb that's out near a point. Returns whether there was one. */
  tap(point: Point): boolean {
    for (const string of this.strings) {
      for (const bulb of string.bulbs) {
        const { x, y } = along(string, bulb.along);
        if (bulb.lit || Math.hypot(x - point.x, y - point.y) > TAP_REACH) continue;
        bulb.lit = true;
        return true;
      }
    }
    return false;
  }

  private wait(): number {
    return 20 + this.random() * 30;
  }

  /** A place near the end of the limb that's closest to a height, on one side of the tree. */
  private pin(side: number, up: number): Pin {
    const near = LIMBS.map((plan, i) => ({ i, away: plan.dir === side ? Math.abs(plan.up - up) : Infinity }));
    const { i } = near.reduce((a, b) => (b.away < a.away ? b : a));
    return { limb: this.limbs[i]!, at: 0.7 + this.random() * 0.22 };
  }
}

function place({ limb, at }: Pin): Point {
  return limb.body.getWorldPoint({ x: limb.plan.dir * limb.plan.length * at, y: 0 });
}

/** A point part of the way along a string, as it hangs now. */
export function along({ from, to, sag }: LightString, t: number): Point {
  const [a, b] = [place(from), place(to)];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t) };
}
