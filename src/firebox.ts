import { Container, type Sprite } from "pixi.js";
import type { Hearth } from "./hearth";
import { FIRE, FLOOR_BACK, HEARTH, MANTEL } from "./layout";
import { clamp, css, mix, paint, type Area, type Pen } from "./paint";
import { seeded } from "./random";

const LEFT = FIRE.x - FIRE.width / 2;
const RIGHT = FIRE.x + FIRE.width / 2;
const TOP = FIRE.bottom + FIRE.height;
/** How high a row of bricks is, and how long a brick is. */
const ROW = 0.105;
const BRICK = 0.24;
/** The farthest from the opening that a stone catches the light, in metres. */
const CATCHES = 1.15;
const AREA: Area = { left: HEARTH.x - HEARTH.width / 2 - 0.3, right: HEARTH.x + HEARTH.width / 2 + 0.3, bottom: FLOOR_BACK - 0.1, top: MANTEL.y + 0.05 };

/** A stone of the chimney, the opening, or the hearth, where it was laid. */
export interface Stone {
  shape: Path2D;
  x: number;
  y: number;
  wide: number;
  high: number;
  /** Whether it's part of the fireplace, which stands in front of the chimney's stones. */
  isInFront: boolean;
}

/** The brick wall behind the fire, dark with soot. */
export function drawFirebox(pen: Pen, random: () => number) {
  pen.save();
  pen.beginPath();
  pen.rect(LEFT, FIRE.bottom, FIRE.width, FIRE.height);
  pen.clip();
  drawBricks(pen, 0x1d1210, (up) => css(mix(0x6b3a2a, 0x3b211b, random()), clamp(0.95 - up / FIRE.height)));
  const soot = pen.createLinearGradient(LEFT, 0, RIGHT, 0);
  soot.addColorStop(0, css(0x0c0706, 0.85));
  soot.addColorStop(0.25, css(0x0c0706, 0.1));
  soot.addColorStop(0.75, css(0x0c0706, 0.1));
  soot.addColorStop(1, css(0x0c0706, 0.85));
  pen.fillStyle = soot;
  pen.fillRect(LEFT, FIRE.bottom, FIRE.width, FIRE.height);
  pen.restore();
}

/** The same wall as the fire lights it, which fades to nothing away from the flames. */
function drawLitBricks(pen: Pen) {
  const random = seeded(41);
  drawBricks(pen, 0x5a2412, () => css(mix(0xd8763a, 0x9a431f, random())));
  pen.globalCompositeOperation = "destination-in";
  pen.translate(FIRE.x, FIRE.bottom + 0.2);
  pen.scale(0.98, 1.08);
  const reach = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, alpha] of [[0, 1], [0.35, 0.86], [0.6, 0.5], [0.82, 0.18], [1, 0]] as const) reach.addColorStop(at, css(0xffffff, alpha));
  pen.fillStyle = reach;
  pen.fillRect(-3, -3, 6, 6);
}

/** Rows of bricks over mortar. `color` gives a brick's colour from how far its row is above the floor. */
function drawBricks(pen: Pen, mortar: number, color: (up: number) => string) {
  pen.fillStyle = css(mortar);
  pen.fillRect(LEFT, FIRE.bottom, FIRE.width, FIRE.height);
  for (let row = 0; row * ROW < FIRE.height; row++) {
    for (let x = LEFT - (row % 2) * (BRICK / 2); x < RIGHT; x += BRICK) {
      pen.fillStyle = color(row * ROW);
      pen.fillRect(x + 0.008, FIRE.bottom + row * ROW + 0.008, BRICK - 0.016, ROW - 0.015);
    }
  }
}

/** The light of the fire on the bricks behind it, and on the stones, the hearth, and the mantel around it. */
export class Firelight {
  readonly shape = new Container();
  private readonly inside: Sprite;
  private readonly around: Sprite;
  /** The stones to the left and to the right, which flicker separately. */
  private readonly sides: Sprite[];

  constructor(stones: Stone[], sharpness: number) {
    this.inside = paint({ left: LEFT, right: RIGHT, bottom: FIRE.bottom, top: TOP }, sharpness, drawLitBricks);
    this.around = paint(AREA, sharpness, drawAround);
    this.sides = [-1, 1].map((side) => paint(AREA, sharpness, (pen) => drawCaught(pen, stones, side)));
    this.shape.addChild(...this.sides, this.around, this.inside);
  }

  /** `dark` is how dark it is outside, from 0 to 1. */
  draw({ time, burning, heat, flare, duck, draft }: Hearth, dark: number) {
    const bright = (0.52 + 0.4 * (burning - 0.3) + 0.22 * heat + 0.35 * flare + 0.2 * draft) * (1 - 0.7 * duck);
    const seen = 0.3 + 0.7 * dark;
    this.inside.alpha = clamp(bright + 0.12);
    this.around.alpha = clamp(bright * seen);
    this.sides.forEach((sprite, i) => {
      const flicker = 0.1 * Math.sin(time * 4.1 + i * 2.4) + 0.07 * Math.sin(time * 7.7 + i * 4);
      sprite.alpha = clamp((bright + flicker) * seen);
    });
  }
}

/** The light on the edges of the stones that face the opening, on one side of its middle. */
function drawCaught(pen: Pen, stones: Stone[], side: number) {
  const catchLight = ({ shape, x, y, wide, high }: Stone) => {
    // The nearest place in the opening is where its light comes from.
    const from = { x: clamp(x, LEFT + 0.2, RIGHT - 0.2), y: clamp(y, FIRE.bottom + 0.1, TOP - 0.15) };
    const [dx, dy] = [from.x - x, from.y - y];
    const far = Math.max(Math.hypot(dx, dy), 0.01);
    const strength = 0.9 * clamp(1 - (far - 0.2) / CATCHES) ** 1.6;
    if (strength < 0.02) return;
    const [ux, uy] = [dx / far, dy / far];
    const half = (Math.abs(ux) * wide + Math.abs(uy) * high) / 2;
    const edge = pen.createLinearGradient(x + ux * half, y + uy * half, x - ux * half * 0.5, y - uy * half * 0.5);
    edge.addColorStop(0, css(0xffc27a, strength));
    edge.addColorStop(0.3, css(0xff9a48, strength * 0.62));
    edge.addColorStop(1, css(0xf07a30, 0));
    pen.fillStyle = edge;
    pen.fill(shape);
  };
  const isHere = ({ x }: Stone) => (side < 0 ? x < FIRE.x : x >= FIRE.x);
  stones.filter((stone) => !stone.isInFront && isHere(stone)).forEach(catchLight);
  // The fireplace covers the chimney's stones behind it.
  pen.clearRect(LEFT - 0.14, FIRE.bottom, FIRE.width + 0.28, FIRE.height + 0.26);
  pen.clearRect(AREA.left, AREA.bottom, AREA.right - AREA.left, HEARTH.top - AREA.bottom);
  stones.filter((stone) => stone.isInFront && isHere(stone)).forEach(catchLight);
  pen.clearRect(LEFT, FIRE.bottom, FIRE.width, FIRE.height);
  // The mantel and its brackets are in front of the stones.
  pen.clearRect(AREA.left, MANTEL.y - 0.22, AREA.right - AREA.left, 1);
  for (const x of [-MANTEL.width / 2 + 0.16, MANTEL.width / 2 - 0.34]) pen.clearRect(HEARTH.x + x, MANTEL.y - 0.46, 0.18, 0.26);
}

/** The light on the hearth in front of the fire, and on the mantel from below. */
function drawAround(pen: Pen) {
  const half = MANTEL.width / 2;
  pen.save();
  pen.beginPath();
  pen.rect(HEARTH.x - HEARTH.width / 2 - 0.13, HEARTH.top - 0.16, HEARTH.width + 0.31, 0.16);
  pen.clip();
  pen.translate(FIRE.x, HEARTH.top);
  pen.scale(1.25, 0.2);
  const pool = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  pool.addColorStop(0, css(0xffc880, 0.95));
  pool.addColorStop(0.5, css(0xff9440, 0.6));
  pool.addColorStop(1, css(0xf07a30, 0));
  pen.fillStyle = pool;
  pen.fillRect(-2, -1, 4, 1);
  pen.restore();

  pen.save();
  pen.beginPath();
  pen.rect(HEARTH.x - half, MANTEL.y - 0.22, MANTEL.width, 0.22);
  pen.clip();
  pen.translate(FIRE.x, MANTEL.y - 0.22);
  pen.scale(1.2, 0.13);
  const under = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  under.addColorStop(0, css(0xffa04c, 0.8));
  under.addColorStop(0.5, css(0xff8a38, 0.38));
  under.addColorStop(1, css(0xf07a30, 0));
  pen.fillStyle = under;
  pen.fillRect(-2, 0, 4, 1);
  pen.restore();
}
