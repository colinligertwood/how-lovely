/** How dark it has to be outside for the sleigh to be out, from 0 to 1. */
const NIGHT = 0.6;
/** The shortest and the longest that it's dark before the sleigh is first seen, and then between one time and the next, in seconds. */
const FIRST = [20, 45] as const;
const AGAIN = [120, 240] as const;
/** How long it takes to cross the window, in seconds. */
const CROSSING = 11;

/** A flight across the window. */
export interface Flight {
  /** 1 for flying to the right, -1 for to the left. */
  way: 1 | -1;
  /** How far across it is, from 0 to 1. */
  part: number;
}

/** When Santa's sleigh is seen: now and then after dark, and whenever it's called. */
export class Sleigh {
  flight: Flight | null = null;
  /** How much more darkness there is before the next flight, in seconds. */
  private wait: number;

  constructor(private readonly random: () => number = Math.random) {
    this.wait = this.between(FIRST);
  }

  /** `dark` is how dark it is outside, from 0 to 1. A flight that has started always finishes. */
  step(seconds: number, dark: number) {
    if (this.flight) {
      this.flight.part += seconds / CROSSING;
      if (this.flight.part >= 1) this.flight = null;
      return;
    }
    if (dark < NIGHT) return;
    this.wait -= seconds;
    if (this.wait > 0) return;
    this.call();
  }

  /** Brings the sleigh, at any time of day, unless it's already there. */
  call() {
    if (this.flight) return;
    this.wait = this.between(AGAIN);
    this.flight = { way: this.random() < 0.5 ? 1 : -1, part: 0 };
  }

  private between([least, most]: readonly [number, number]): number {
    return least + this.random() * (most - least);
  }
}
