/** How far a pointer goes to turn a knob all the way, in metres. */
const TRAVEL = 0.9;
/** A touch that moves less than this, in metres, is a tap. */
const TAP_REACH = 0.05;
/** How far round a knob turns between its two ends, in radians. */
export const SWEEP = 4.6;

export interface Point {
  x: number;
  y: number;
}

/** What a turn of a knob did: switched something on or off, or passed one of its ten marks. */
export type Turn = "on" | "off" | "notch" | null;

/** A knob that's turned by dragging, and that a tap switches off, or on again to where it was. */
export class Knob {
  /** From 0, which is off, to 1. */
  level: number;
  private before: number;
  private hold: { id: number; from: Point; at: Point; moved: number } | null = null;

  /** `usual` is where a tap turns it the first time, if it starts off. `isOn` says whether a point is on it. */
  constructor(level: number, usual: number, private readonly isOn: (point: Point) => boolean) {
    this.level = Math.min(Math.max(level, 0), 1);
    this.before = this.level || usual;
  }

  /** Takes hold of it if a point is on it. */
  grab(id: number, { x, y }: Point): boolean {
    if (this.hold || !this.isOn({ x, y })) return false;
    this.hold = { id, from: { x, y }, at: { x, y }, moved: 0 };
    return true;
  }

  /** Whether something has hold of it. */
  protected get isHeld(): boolean {
    return this.hold !== null;
  }

  /** Follows a pointer that has hold of it. */
  move(id: number, { x, y }: Point): Turn {
    const { hold } = this;
    if (hold?.id !== id) return null;
    const by = { x: x - hold.at.x, y: y - hold.at.y };
    hold.moved += Math.hypot(by.x, by.y);
    hold.at = { x, y };
    return hold.moved < TAP_REACH ? null : this.drag(by, { x: x - hold.from.x, y: y - hold.from.y });
  }

  /** Turns it by how far the pointer has just moved: up or to the right is more. `total` is how far it is from where it took hold. */
  protected drag(by: Point, _total: Point): Turn {
    return this.turn(this.level + (by.x + by.y) / TRAVEL);
  }

  /** Lets go of it. After a tap, it's switched on or off. */
  release(id: number): Turn {
    const { hold } = this;
    if (hold?.id !== id) return null;
    this.hold = null;
    if (hold.moved >= TAP_REACH) return null;
    if (this.level === 0) return this.turn(this.before);
    this.before = this.level;
    return this.turn(0);
  }

  private turn(to: number): Turn {
    const from = this.level;
    this.level = Math.min(Math.max(to, 0), 1);
    if ((from === 0) !== (this.level === 0)) return from === 0 ? "on" : "off";
    return Math.floor(from * 10) !== Math.floor(this.level * 10) ? "notch" : null;
  }
}
