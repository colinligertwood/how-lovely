import { Knob } from "./knob";
import { DIMMER, clockPlace } from "./layout";

const DIMMER_REACH = 0.3;
/** How bright a tap turns the lamp the first time, from 0 to 1. */
const USUAL_LIGHT = 0.7;
/** How quickly the lamp brightens and fades. */
const LAMP_SPEED = 9;

interface Point {
  x: number;
  y: number;
}

/** The clock over the mantel, which can be set, and the floor lamp, which has a dimmer. */
export class Room {
  readonly dimmer = new Knob(0, USUAL_LIGHT, ({ x, y }) => Math.hypot(x - DIMMER.x, y - DIMMER.y) <= DIMMER_REACH);
  /** How bright the lamp is now, from 0 to 1. */
  lamp = 0;
  private height = 0;
  private hold: { id: number; angle: number } | null = null;

  /** `hours` is the time to start at, from midnight. */
  constructor(public hours: number) {}

  fit(height: number) {
    this.height = height;
  }

  step(seconds: number) {
    if (!this.hold) this.turn(seconds / 3600);
    this.lamp += (this.dimmer.level - this.lamp) * Math.min(Math.max(seconds * LAMP_SPEED, 0), 1);
  }

  /** Takes hold of the clock's hands if a point is on its face. */
  grab(id: number, point: Point): boolean {
    const { x, y, face } = clockPlace(this.height);
    if (this.hold || Math.hypot(point.x - x, point.y - y) > face * 1.15) return false;
    this.hold = { id, angle: this.angleOf(point) };
    return true;
  }

  /** Turns the hour hand as far round as the pointer has gone. Returns whether it passed a quarter of an hour. */
  move(id: number, point: Point): boolean {
    if (this.hold?.id !== id) return false;
    const angle = this.angleOf(point);
    const turned = ((angle - this.hold.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.hold.angle = angle;
    const before = Math.floor(this.hours * 4);
    this.turn((turned / (Math.PI * 2)) * 12);
    return Math.floor(this.hours * 4) !== before;
  }

  release(id: number) {
    if (this.hold?.id === id) this.hold = null;
  }

  private turn(hours: number) {
    this.hours = (((this.hours + hours) % 24) + 24) % 24;
  }

  /** The angle of a point about the middle of the clock, clockwise from 12. */
  private angleOf(point: Point): number {
    const { x, y } = clockPlace(this.height);
    return Math.atan2(point.x - x, point.y - y);
  }
}
