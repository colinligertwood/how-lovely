import { SWITCH, clockPlace } from "./layout";

const SWITCH_REACH = 0.3;
/** How quickly the lantern brightens and fades. */
const LAMP_SPEED = 9;

interface Point {
  x: number;
  y: number;
}

/** The clock over the mantel, which can be set, and the lantern, which has a switch. */
export class Room {
  lampOn = false;
  /** How bright the lantern is now, from 0 to 1. */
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
    this.lamp += ((this.lampOn ? 1 : 0) - this.lamp) * Math.min(Math.max(seconds * LAMP_SPEED, 0), 1);
  }

  /** Flips the switch if a point is on it. */
  flip(point: Point): boolean {
    if (Math.hypot(point.x - SWITCH.x, point.y - SWITCH.y) > SWITCH_REACH) return false;
    this.lampOn = !this.lampOn;
    return true;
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
