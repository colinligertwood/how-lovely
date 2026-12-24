/** The breeze between gusts, and how much it wanders, in metres a second. */
const BREEZE = 0.16;
const WANDER = 0.1;
/** The softest and the hardest gust. */
const GUST = [0.9, 2.2] as const;
/** How long a gust takes to get up and to die down, in seconds. */
const GETS_UP = 1.1;
const DIES_DOWN = 2.8;
/** The shortest and the longest that a gust blows for in between, and the quiet from the end of one to the start of the next. */
const BLOWS = [0.6, 2.6] as const;
const QUIET = [7, 24] as const;
/** How much later a gust reaches a place than one a metre to its left, in seconds. */
const LATER = 0.14;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** The wind outside, which blows to the right: a light breeze, with a gust now and then that crosses the window. */
export class Wind {
  private time = 0;
  private gust: { from: number; blows: number; speed: number };

  constructor(private readonly random: () => number = Math.random) {
    this.gust = this.nextGust(0);
  }

  step(seconds: number) {
    this.time += seconds;
    const { from, blows } = this.gust;
    const over = from + GETS_UP + blows + DIES_DOWN;
    // By then it has also left the far side of the window.
    if (this.time > over + 2) this.gust = this.nextGust(this.time);
  }

  /** Starts a hard gust now, unless there's one already. */
  blow() {
    if (this.time < this.gust.from) this.gust = { from: this.time, blows: BLOWS[1], speed: GUST[1] };
  }

  /** How hard it's gusting `x` metres from the left of the window, from 0 to 1. */
  gusting(x: number): number {
    const { from, blows, speed } = this.gust;
    const since = this.time - from - x * LATER;
    return (smooth(since / GETS_UP) * (1 - smooth((since - GETS_UP - blows) / DIES_DOWN)) * speed) / GUST[1];
  }

  /** How fast it blows there, in metres a second. */
  speed(x: number): number {
    const breeze = BREEZE + WANDER * Math.sin(this.time * 0.31) * Math.sin(this.time * 0.17 + 1);
    return breeze + GUST[1] * this.gusting(x);
  }

  private nextGust(after: number) {
    return { from: after + this.between(QUIET), blows: this.between(BLOWS), speed: this.between(GUST) };
  }

  private between([least, most]: readonly [number, number]): number {
    return least + this.random() * (most - least);
  }
}
