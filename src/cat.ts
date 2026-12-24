import { CAT } from "./layout";

/** The softest sound that wakes it, and the softest that makes it jump, from 0 to 1. */
const WAKES = 0.2;
const STARTLES = 0.55;
/** How long it is before it can be startled again, in seconds. */
const NERVES = 7;
/** How far away a sound is when it's half as loud to it, in metres. */
const EARSHOT = 9;
/** How fast it jumps, and how fast it's pulled back down, in metres and seconds. */
const JUMP = 1.5;
const FALL = 9;

const clamp = (value: number, least = 0, most = 1) => Math.min(Math.max(value, least), most);

/** The cat on the armchair. It sleeps, and looks up when something lands on the floor. */
export class Cat {
  /** How far its head is up, from 0, asleep, to 1. */
  head = 0;
  /** How frightened it is, from 0 to 1. */
  fright = 0;
  /** Which way it's looking, from -1 for the left to 1 for the right. */
  look = 0;
  /** How high it has jumped off the chair, in metres. */
  height = 0;
  private time = 0;
  private awakeUntil = 0;
  private startledAt = -Infinity;
  private twitchedAt = -Infinity;
  private heardAt = 0;

  /** How far its chest is out, from -1 to 1. */
  get breath(): number {
    return Math.sin(this.time * 1.7);
  }

  /** How far its ears are turned by what it heard, from -1 to 1. */
  get ears(): number {
    const since = this.time - this.twitchedAt;
    return Math.sin(since * 32) * Math.exp(-since * 6);
  }

  /** How far open its eyes are, from 0 to 1. It blinks now and then. */
  get eyes(): number {
    const isBlinking = this.fright < 0.1 && this.time % 3.1 < 0.13;
    return isBlinking ? 0 : clamp((this.head - 0.3) / 0.4);
  }

  /** Something landed on the floor at `x`, as hard as `strength` from 0 to 1. */
  hear(x: number, strength: number) {
    const loud = strength / (1 + Math.abs(x - CAT.x) / EARSHOT);
    this.twitchedAt = this.time;
    if (loud < WAKES) return;
    this.heardAt = clamp((x - CAT.x) / 3, -1, 1);
    this.awakeUntil = Math.max(this.awakeUntil, this.time + 1.5 + loud * 4);
    if (loud < STARTLES || this.time - this.startledAt < NERVES) return;
    this.startledAt = this.time;
    this.fright = 1;
  }

  step(seconds: number) {
    this.time += seconds;
    const isAwake = this.time < this.awakeUntil;
    // It looks up quickly, and nods off slowly.
    this.head += ((isAwake ? 1 : 0) - this.head) * (1 - Math.exp(-seconds * (isAwake ? 9 : 1.1)));
    this.look += ((isAwake ? this.heardAt : 0) - this.look) * (1 - Math.exp(-seconds * 6));
    this.fright *= Math.exp(-seconds * 1.4);
    const since = this.time - this.startledAt;
    this.height = Math.max(since * JUMP - (FALL * since ** 2) / 2, 0) || 0;
  }
}
