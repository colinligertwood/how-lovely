import { starTop, type Frame } from "./layout";

/** How close to the side of the screen, in pixels, something is carried to slide the room. */
const EDGE = 46;
/** How fast it slides then, in metres a second. */
const CARRY_SPEED = 5;
/** How far something has to be moved towards a side to slide the room, when it was picked up there. */
const TOWARDS = 14;
/** A slide let go of faster than this, in metres a second, goes on to the end of the room it's moving to. */
const FLING = 0.6;
/** How quickly the room comes to rest at an end. */
const SETTLE = 5;
/** How long the opening takes to cross the room, in seconds, and how much of that it rests at the fire first. */
const PAN_SECONDS = 7;
const PAN_REST = 0.12;
/** How many times faster it goes when it's hurried. */
const HURRY = 6;
/** The least of the room that's in view, in metres, when the opening starts. */
const CLOSE = { across: 4.1, up: 4.2 };

interface Point {
  x: number;
  y: number;
}

interface Carried {
  from: Point;
  at: Point;
  /** How far above the pointer it's carried, in pixels. */
  lift: number;
}

const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most);

/**
 * The part of the room that's on screen, for a screen too small for all of it. An empty place can
 * be dragged to slide the room, and so can something carried to the side of the screen. The room
 * comes to rest with either the tree or the fire in view.
 *
 * In the opening, the view crosses the room from the fire to where it rests with the tree in
 * view, and waits there until `start()`.
 */
export class Camera {
  /** The bottom left corner of what's in view, in metres. */
  x = 0;
  y = 0;
  frame!: Frame;
  /** How much closer the view is than the whole frame. */
  private zoom = 1;
  /** How far through the opening it is, from 0 to 1, or null after it. */
  private panned: number | null = 0;
  private pace = 1;
  /** Whether it's on its way down to the floor. */
  private falling = false;
  private drag: { id: number; at: Point } | null = null;
  private readonly carried = new Map<number, Carried>();
  /** How fast it's sliding, in metres a second. */
  private speed: Point = { x: 0, y: 0 };
  /** Where it's going across the room. */
  private goal: number | null = null;

  /** The furthest that the view goes left, right, up, and down. */
  private get ends() {
    const { left, right, top, below, across, up } = this.frame;
    return { left, right: Math.max(right - across, left), top: Math.max(top - up, -below), bottom: -below };
  }

  /** Whether it's waiting at the tree to be started. */
  get isWaiting(): boolean {
    return this.panned === 1;
  }

  /** How many pixels there are to a metre now. */
  get scale(): number {
    return this.frame.scale * this.zoom;
  }

  /** Fits the view to a screen. */
  fit(frame: Frame) {
    const isAtFloor = !this.frame || this.y < this.ends.bottom + 0.05;
    const atFire = this.frame && this.x < (this.ends.left + this.ends.right) / 2 - 0.01;
    this.frame = frame;
    if (this.panned !== null) return this.pan(0);
    const { left, right, top, bottom } = this.ends;
    this.y = isAtFloor ? bottom : clamp(this.y, bottom, top);
    this.x = this.goal = atFire ? left : right;
  }

  /** Goes straight to the end of the opening. */
  skipOpening() {
    this.panned = 1;
    this.pan(0);
  }

  /** Hurries the opening to its end. */
  hurry() {
    this.pace = HURRY;
  }

  /** Ends the opening. On a screen too low for the whole tree, the view goes down to the floor. */
  start() {
    this.panned = null;
    this.zoom = 1;
    this.goal = this.ends.right;
    this.falling = true;
  }

  /** Moves on through the opening, from close to the fire until the view is at rest at the tree, with the star in sight. */
  private pan(seconds: number) {
    this.panned = Math.min(this.panned! + (seconds * this.pace) / PAN_SECONDS, 1);
    const { across, up } = this.frame;
    const { left, right, top, bottom } = this.ends;
    const closest = clamp(Math.min(up / CLOSE.up, across / CLOSE.across), 1, 1.6);
    const t = clamp((this.panned - PAN_REST) / (1 - PAN_REST), 0, 1);
    const eased = t * t * (3 - 2 * t);
    const wide = across / closest + (across - across / closest) * eased;
    this.zoom = across / wide;
    this.x = left + (right - left) * eased;
    this.y = bottom + (clamp(starTop(this.frame.top) - up, bottom, top) - bottom) * eased;
  }

  /** The place in the room at a point on the screen, in pixels from its top left. */
  toWorld({ x, y }: Point): Point {
    return { x: this.x + x / this.scale, y: this.y + this.frame.up / this.zoom - y / this.scale };
  }

  /** Slides to the end of the room with the tree and the window. */
  showTree() {
    this.goal = this.ends.right;
    this.speed = { x: 0, y: 0 };
  }

  /** Starts to slide the room with a pointer. */
  grab(id: number, at: Point) {
    if (this.drag) return;
    this.drag = { id, at };
    this.speed = { x: 0, y: 0 };
    this.goal = null;
    this.falling = false;
  }

  /** Something in the room is being carried, `lift` metres above a pointer. */
  carry(id: number, at: Point, lift: number) {
    this.carried.set(id, { from: at, at, lift: lift * this.frame.scale });
  }

  /** Moves a pointer. `seconds` is how long it is since it last moved. */
  move(id: number, at: Point, seconds: number) {
    const carried = this.carried.get(id);
    if (carried) carried.at = at;
    if (this.drag?.id !== id) return;
    const { scale } = this.frame;
    const by = { x: (this.drag.at.x - at.x) / scale, y: (at.y - this.drag.at.y) / scale };
    this.drag.at = at;
    this.slide(by);
    const recent = Math.min(Math.max(seconds, 0.001) * 12, 1);
    this.speed.x += (by.x / Math.max(seconds, 0.001) - this.speed.x) * recent;
    this.speed.y += (by.y / Math.max(seconds, 0.001) - this.speed.y) * recent;
  }

  release(id: number) {
    this.carried.delete(id);
    if (this.drag?.id !== id) return;
    this.drag = null;
    if (Math.abs(this.speed.x) > FLING) this.goal = this.speed.x < 0 ? this.ends.left : this.ends.right;
  }

  /** Slides by a distance in pixels, for a wheel or a trackpad. */
  scroll(x: number, y: number) {
    if (this.panned !== null) return;
    this.falling = false;
    this.goal = null;
    this.slide({ x: x / this.frame.scale, y: -y / this.frame.scale });
  }

  /** Whether the pointers that are held are over different places in the room afterwards. */
  step(seconds: number): boolean {
    const before = { x: this.x, y: this.y };
    if (this.panned !== null) {
      this.pan(seconds);
      return false;
    }
    if (this.drag) return false;
    const pull = this.pull();
    if (pull.x !== 0 || pull.y !== 0) {
      this.goal = null;
      this.falling = false;
      this.slide({ x: pull.x * CARRY_SPEED * seconds, y: pull.y * CARRY_SPEED * seconds });
    } else {
      const { left, right } = this.ends;
      this.goal ??= this.x < (left + right) / 2 ? left : right;
      const part = 1 - Math.exp(-SETTLE * seconds);
      this.x += (this.goal - this.x) * part;
      if (Math.abs(this.goal - this.x) < 0.002) this.x = this.goal;
      this.slide({ x: 0, y: this.falling ? (this.ends.bottom - this.y) * part * 0.5 : this.speed.y * seconds });
    }
    this.speed.y *= Math.exp(-4 * seconds);
    return this.x !== before.x || this.y !== before.y;
  }

  /** Which way what's carried to the sides of the screen slides the room, from -1 to 1 across and up. */
  private pull(): Point {
    const { scale, across, up } = this.frame;
    const [width, height] = [across * scale, up * scale];
    const towards = (at: number, from: number, size: number, margin = EDGE) => {
      if (at < margin && (from > margin || from - at > TOWARDS)) return -clamp((margin - at) / EDGE, 0.3, 1);
      const [far, start] = [size - at, size - from];
      if (far < EDGE && (start > EDGE || start - far > TOWARDS)) return clamp((EDGE - far) / EDGE, 0.3, 1);
      return 0;
    };
    let pull = { x: 0, y: 0 };
    for (const { at, from, lift } of this.carried.values()) {
      pull = { x: pull.x + towards(at.x, from.x, width), y: pull.y - towards(at.y, from.y, height, EDGE + lift) };
    }
    return { x: clamp(pull.x, -1, 1), y: clamp(pull.y, -1, 1) };
  }

  private slide({ x, y }: Point) {
    const { left, right, top, bottom } = this.ends;
    this.x = clamp(this.x + x, left, Math.max(right, this.x));
    this.y = clamp(this.y + y, bottom, top);
  }
}
