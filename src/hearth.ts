import { BASKET, FIRE, isInFire } from "./layout";

/** How long a log burns, in seconds, and how much of that it dies down for at the end. */
const BURNS = 210;
const DIES = 70;
/** How much warmer each log makes the fire, which is at its hottest at 1. */
const WARMTH = 0.4;
/** Where the logs that have been put on the fire lie, from the middle of its floor. */
export const PILE = [
  { x: -0.17, y: 0.42, angle: 0.13 },
  { x: 0.2, y: 0.43, angle: -0.16 },
  { x: 0.01, y: 0.55, angle: 0.05 },
];
/** The most logs that can be out of the basket and not yet on the fire. */
export const MOST_OUT = 4;
/** How far outside the opening a log can be let go and still land in the fire, in metres. */
const NEAR = 0.2;
const MOST_SPARKS = 90;
/** How many sparks a second the hardest gust pulls out of the fire. */
const DRAWN_SPARKS = 16;

export type HearthEvent = { type: "poke" } | { type: "blaze" } | { type: "feed" } | { type: "basket" };

interface Point {
  x: number;
  y: number;
}

/** A log that's out of the basket. */
interface Stick extends Point {
  angle: number;
}

interface Hold {
  stick: Stick;
  target: Point;
  /** How far above the pointer it's carried. */
  lift: number;
}

/** A log that's been let go, on its way to a place on the pile, or back to the basket when `place` is null. */
interface Toss {
  stick: Stick;
  from: Stick;
  to: Stick;
  /** How high its path rises, in metres. */
  rise: number;
  age: number;
  seconds: number;
  place: number | null;
}

export interface Spark extends Point {
  vx: number;
  vy: number;
  age: number;
  lasts: number;
  /** Where it is in its swirl from side to side. */
  phase: number;
}

export interface Puff extends Point {
  vx: number;
  vy: number;
  age: number;
  lasts: number;
  size: number;
}

/**
 * The fire, which never goes out, and the basket of logs beside it, which never runs out. A poke
 * sends sparks up the chimney, each log makes the fire burn higher for a few minutes, and a gust
 * of wind over the chimney draws it up.
 */
export class Hearth {
  /** How brightly the fire flickers, from 0 to 1. */
  burning = 0.5;
  /** How much the logs that have been put on it add, from 0 to 1. */
  heat = 0;
  /** How far it has flared up for a moment, from 0 to 1. */
  flare = 0;
  /** How far it has shrunk back from what's in it, from 0 to 1. */
  duck = 0;
  /** How hard the wind draws the fire up the chimney, from 0 to 1. It surges as it blows. */
  draft = 0;
  /** How long the fire has burned, in seconds. This runs faster in a draft, as the flames do. */
  time = 0;
  /** How far round the loose log has settled, in radians. */
  lean = 0;
  sparks: Spark[] = [];
  puffs: Puff[] = [];
  /** The logs on the pile, each with its place and how long it has burned, in seconds. */
  logs: { place: number; age: number }[] = [];
  private readonly holds = new Map<number, Hold>();
  private tosses: Toss[] = [];
  private events: HearthEvent[] = [];
  private settlesAt = 0;
  private pokedAt = -Infinity;
  private isDucking = false;

  constructor(private readonly random: () => number = Math.random) {}

  takeEvents(): HearthEvent[] {
    const taken = this.events;
    this.events = [];
    return taken;
  }

  /** The logs that are out of the basket. */
  get sticks(): (Stick & { isGoingIn: boolean })[] {
    return [
      ...[...this.holds.values()].map(({ stick }) => ({ ...stick, isGoingIn: false })),
      ...this.tosses.map(({ stick, place, age, seconds }) => ({ ...stick, isGoingIn: place !== null && age > seconds * 0.5 })),
    ];
  }

  /** Stirs the fire at a point. Returns whether it's there. */
  poke(point: Point): boolean {
    if (!isInFire(point)) return false;
    this.flare = Math.max(this.flare, 0.6);
    this.pokedAt = this.time;
    this.settlesAt = this.between(0.05, 0.13) * (this.settlesAt > 0 ? -1 : 1);
    this.spray(26, point.x);
    this.events.push({ type: "poke" });
    return true;
  }

  /** The fire flares up by itself. */
  blaze() {
    this.flare = 1;
    this.spray(50, FIRE.x);
    this.events.push({ type: "blaze" });
  }

  /** Takes a log out of the basket. `lift` is how far above the pointer it's carried. */
  grab(id: number, point: Point, lift: number): boolean {
    this.release(id);
    const { x, y, half, height } = BASKET;
    if (Math.abs(point.x - x) > half + 0.06 || point.y < y - 0.08 || point.y > y + height) return false;
    if (this.holds.size + this.tosses.length >= MOST_OUT) return false;
    this.holds.set(id, { stick: inBasket(), target: { x: point.x, y: point.y + lift }, lift });
    return true;
  }

  move(id: number, { x, y }: Point) {
    const hold = this.holds.get(id);
    if (hold) hold.target = { x, y: Math.max(y + hold.lift, 0.1) };
  }

  /** Lets go of a log. It lands on the fire if it's over it, and otherwise hops back into the basket. */
  release(id: number) {
    const hold = this.holds.get(id);
    if (!hold) return;
    this.holds.delete(id);
    const { stick } = hold;
    const place = isInFire(stick, NEAR) ? this.freePlace() : null;
    const spot = place === null ? null : PILE[place]!;
    const to = spot ? { x: FIRE.x + spot.x, y: FIRE.bottom + spot.y, angle: spot.angle } : inBasket();
    const far = Math.hypot(to.x - stick.x, to.y - stick.y);
    this.tosses.push({
      stick,
      from: { ...stick },
      to: spot ? to : { ...to, angle: to.angle - Math.sign(to.x - stick.x || 1) * Math.PI * 2 },
      rise: spot ? 0.12 : 0.35 + far * 0.12,
      age: 0,
      seconds: spot ? 0.32 : 0.5 + far * 0.09,
      place,
    });
  }

  /** The fire shrinks back from something that's dropped in it. */
  swallow() {
    this.isDucking = true;
  }

  /** It coughs that out again, with a puff of soot. */
  cough() {
    this.isDucking = false;
    this.flare = 1;
    this.spray(18, FIRE.x);
    for (let i = 0; i < 12; i++) {
      this.puffs.push({
        x: FIRE.x + this.between(-0.3, 0.3),
        y: FIRE.bottom + this.between(0.3, 0.7),
        vx: this.between(-0.7, 0.7),
        vy: this.between(0.15, 0.8),
        age: 0,
        lasts: this.between(0.9, 1.8),
        size: this.between(0.2, 0.42),
      });
    }
  }

  /** `gust` is how hard the wind is gusting over the chimney, from 0 to 1. */
  step(seconds: number, gust = 0) {
    this.time += seconds * (1 + 0.8 * this.draft);
    const t = this.time;
    const surge = 0.84 + 0.1 * Math.sin(t * 1.9) + 0.06 * Math.sin(t * 4.3 + 1);
    this.draft += (gust * surge - this.draft) * (1 - Math.exp(-seconds * 5));
    if (gust === 0 && this.draft < 0.005) this.draft = 0;
    if (this.draft > 0 && this.random() < DRAWN_SPARKS * this.draft * seconds) this.spray(1, FIRE.x + this.between(-0.25, 0.25));
    const flicker = 0.5 + 0.22 * Math.sin(t * 2.1) + 0.16 * Math.sin(t * 5.3 + 1) + 0.12 * Math.sin(t * 9.7 + 2);
    this.burning += (flicker - this.burning) * Math.min(seconds * 7, 1);

    for (const log of this.logs) log.age += seconds;
    this.logs = this.logs.filter(({ age }) => age < BURNS);
    const warmth = this.logs.reduce((sum, { age }) => sum + WARMTH * Math.min((BURNS - age) / DIES, 1), 0);
    this.heat += (Math.min(warmth, 1) - this.heat) * (1 - Math.exp(-seconds * 1.2));
    this.flare *= Math.exp(-seconds * 1.3);
    this.duck += ((this.isDucking ? 1 : 0) - this.duck) * (1 - Math.exp(-seconds * 9));
    const since = t - this.pokedAt;
    this.lean += (this.settlesAt - this.lean) * (1 - Math.exp(-seconds * 10));
    if (since < 1) this.lean += 0.5 * seconds * Math.sin(since * 26) * Math.exp(-since * 4);

    this.carry(seconds);
    this.drift(seconds);
  }

  /** How much of a log is left, from 1 down to 0. */
  static left(age: number): number {
    return Math.max(1 - age / BURNS, 0);
  }

  private carry(seconds: number) {
    for (const { stick, target } of this.holds.values()) {
      const part = 1 - Math.exp(-seconds * 18);
      const by = (target.x - stick.x) * part;
      stick.x += by;
      stick.y += (target.y - stick.y) * part;
      // It tips back as it's moved.
      const tip = Math.min(Math.max((-by / Math.max(seconds, 0.001)) * 0.12, -0.5), 0.5);
      stick.angle += (0.1 + tip - stick.angle) * (1 - Math.exp(-seconds * 9));
    }
    for (const toss of this.tosses) {
      toss.age += seconds;
      const { stick, from, to, rise } = toss;
      const part = Math.min(toss.age / toss.seconds, 1);
      stick.x = from.x + (to.x - from.x) * part;
      stick.y = from.y + (to.y - from.y) * part + rise * 4 * part * (1 - part);
      stick.angle = from.angle + (to.angle - from.angle) * part;
    }
    const landed = this.tosses.filter(({ age, seconds: whole }) => age >= whole);
    this.tosses = this.tosses.filter((toss) => !landed.includes(toss));
    for (const { place } of landed) {
      if (place === null) {
        this.events.push({ type: "basket" });
        continue;
      }
      this.logs = [...this.logs.filter((log) => log.place !== place), { place, age: 0 }];
      this.flare = 1;
      this.spray(40, FIRE.x + PILE[place]!.x);
      this.events.push({ type: "feed" });
    }
  }

  private drift(seconds: number) {
    for (const spark of this.sparks) {
      spark.age += seconds;
      spark.x += (spark.vx + 0.5 * Math.sin(spark.age * 7 + spark.phase)) * seconds;
      spark.y += (spark.vy + 1.1 * this.draft) * seconds;
      spark.vx *= Math.exp(-seconds * 2);
    }
    for (const puff of this.puffs) {
      puff.age += seconds;
      puff.x += puff.vx * seconds;
      puff.y += puff.vy * seconds;
      puff.vx *= Math.exp(-seconds * 1.8);
    }
    this.sparks = this.sparks.filter(({ age, lasts }) => age < lasts);
    this.puffs = this.puffs.filter(({ age, lasts }) => age < lasts);
  }

  private spray(count: number, x: number) {
    for (let i = 0; i < count && this.sparks.length < MOST_SPARKS; i++) {
      this.sparks.push({
        x: x + this.between(-0.22, 0.22),
        y: FIRE.bottom + this.between(0.2, 0.45),
        vx: this.between(-0.7, 0.7),
        vy: this.between(0.6, 1.9),
        age: -this.between(0, 0.25),
        lasts: this.between(0.7, 1.7),
        phase: this.between(0, Math.PI * 2),
      });
    }
  }

  /** An empty place on the pile, or else the place of the log that's burned the longest. */
  private freePlace(): number {
    const coming = this.tosses.map(({ place }) => place);
    const places = PILE.map((_, i) => i).filter((i) => !coming.includes(i));
    const age = (place: number) => this.logs.find((log) => log.place === place)?.age ?? Infinity;
    return (places.length > 0 ? places : [0]).reduce((a, b) => (age(b) > age(a) ? b : a));
  }

  private between(least: number, most: number): number {
    return least + this.random() * (most - least);
  }
}

const inBasket = (): Stick => ({ x: BASKET.x, y: BASKET.y + 0.4, angle: 0.3 });
