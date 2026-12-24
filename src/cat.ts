import { ARMCHAIR, CAT, isOnCat } from "./layout";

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
/** When it starts to purr after it settles down, and when it stops, in seconds. */
const PURRS_FROM = 0.7;
const PURRS_UNTIL = 5.5;
/** Where its head is. */
const HEAD_X = CAT.x + 0.2 * ARMCHAIR.size;
/** How long it purrs for after it's petted, and how long its ear stays turned, in seconds. */
const PETTED_SECONDS = 4;
const EAR_SECONDS = 1;
/** How many times sooner it goes back to sleep while it's petted. */
const SOOTHED = 4;
/** How long it's awake for when it's woken, in seconds. */
const WIDE_AWAKE = 9;
/** How long it stares at whoever is watching. */
const STARE_SECONDS = 2;

const clamp = (value: number, least = 0, most = 1) => Math.min(Math.max(value, least), most);

/** The cat on the armchair. It sleeps, looks up when something lands on the floor, and purrs as it settles down again, or when it's petted. */
export class Cat {
  /** How far its head is up, from 0, asleep, to 1. */
  head = 0;
  /** How frightened it is, from 0 to 1. */
  fright = 0;
  /** Which way it's looking, from -1 for the left to 1 for the right. */
  look = 0;
  /** How high it has jumped off the chair, in metres. */
  height = 0;
  /** How loudly it's purring, from 0 to 1. */
  purr = 0;
  /** How far it has turned an ear to the hand that's petting it: from -1 for its left one on the screen to 1 for its right. */
  ear = 0;
  private time = 0;
  private awakeUntil = 0;
  private startledAt = -Infinity;
  private twitchedAt = -Infinity;
  private heardAt = 0;
  private staresFrom = -Infinity;
  private wokenAt = -Infinity;
  /** When it last settled down, or null while it's awake or before it has ever woken. */
  private settledAt: number | null = null;
  private wasAwake = false;
  /** The pointer that's petting it, where that is, and whether it's still on the cat. */
  private hand: { id: number; x: number; isOn: boolean } | null = null;
  private pettedAt = -Infinity;
  private pettedSide = -1;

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
    const lids = this.isStaring ? 0.5 : 1;
    return isBlinking ? 0 : clamp((this.head - 0.3) / 0.4) * lids;
  }

  private get isStaring(): boolean {
    return this.time >= this.staresFrom && this.time < this.staresFrom + STARE_SECONDS;
  }

  /** Starts to pet it, if a pointer is on it. */
  grab(id: number, point: { x: number; y: number }): boolean {
    if (this.hand || !isOnCat(point)) return false;
    this.hand = { id, x: point.x, isOn: true };
    this.feel(this.hand);
    return true;
  }

  move(id: number, point: { x: number; y: number }) {
    if (this.hand?.id !== id) return;
    this.hand = { id, x: point.x, isOn: isOnCat(point) };
  }

  release(id: number) {
    if (this.hand?.id === id) this.hand = null;
  }

  private feel({ x, isOn }: { x: number; isOn: boolean }) {
    if (!isOn) return;
    this.pettedAt = this.time;
    this.pettedSide = x < HEAD_X ? -1 : 1;
  }

  /** Wakes it. It looks around the room for a while before it goes back to sleep. */
  wake() {
    this.wokenAt = this.twitchedAt = this.time;
    this.awakeUntil = Math.max(this.awakeUntil, this.time + WIDE_AWAKE);
    this.heardAt = 0;
    this.pettedAt = -Infinity;
  }

  /** After a delay, in seconds, it gives whoever is watching a long look. */
  stare(delay: number) {
    this.staresFrom = this.time + delay;
  }

  /** Something landed on the floor at `x`, as hard as `strength` from 0 to 1. */
  hear(x: number, strength: number) {
    const loud = strength / (1 + Math.abs(x - CAT.x) / EARSHOT);
    this.twitchedAt = this.time;
    if (loud < WAKES) return;
    this.pettedAt = -Infinity;
    this.heardAt = clamp((x - CAT.x) / 3, -1, 1);
    this.awakeUntil = Math.max(this.awakeUntil, this.time + 1.5 + loud * 4);
    if (loud < STARTLES || this.time - this.startledAt < NERVES) return;
    this.startledAt = this.time;
    this.fright = 1;
  }

  step(seconds: number) {
    this.time += seconds;
    if (this.hand) this.feel(this.hand);
    const petted = this.time - this.pettedAt;
    const isPetted = petted < PETTED_SECONDS && this.fright < 0.15;
    if (isPetted) this.awakeUntil -= seconds * (SOOTHED - 1);
    this.ear += ((petted < EAR_SECONDS ? this.pettedSide : 0) - this.ear) * (1 - Math.exp(-seconds * 9));
    const awake = this.time - this.wokenAt;
    // Once it's woken, it looks one way and then the other.
    if (awake > 1.5 && awake < WIDE_AWAKE) this.heardAt = Math.sin((awake - 1.5) * 1.1);
    const isAwake = this.isStaring || this.time < this.awakeUntil;
    if (isAwake) this.settledAt = null;
    else if (this.wasAwake) this.settledAt = this.time;
    this.wasAwake = isAwake;
    const settled = this.settledAt === null ? 0 : this.time - this.settledAt;
    const isPurring = isPetted || (settled > PURRS_FROM && settled < PURRS_UNTIL);
    // A purr swells and fades gently, and stops short if something wakes it.
    this.purr += ((isPurring ? 1 : 0) - this.purr) * (1 - Math.exp(-seconds * (isAwake && !isPurring ? 14 : 2.2)));
    if (!isPurring && this.purr < 0.01) this.purr = 0;
    // It looks up quickly, and nods off slowly.
    this.head += ((isAwake ? 1 : 0) - this.head) * (1 - Math.exp(-seconds * (isAwake ? 9 : 1.1)));
    this.look += ((isAwake && !this.isStaring ? this.heardAt : 0) - this.look) * (1 - Math.exp(-seconds * 6));
    this.fright *= Math.exp(-seconds * 1.4);
    const since = this.time - this.startledAt;
    this.height = Math.max(since * JUMP - (FALL * since ** 2) / 2, 0) || 0;
  }
}
