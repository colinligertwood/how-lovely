import { Container, type Sprite } from "pixi.js";
import { lengthOf, write } from "./lettering";
import { css, mix, paint, type Pen } from "./paint";
import { drawBerry, drawHolly } from "./trimmings";

const RED = 0xb0202a;
const DEEP_RED = 0x7c1420;
const CREAM = 0xfbf0d2;
const GOLD = 0xe2ab3c;

/** Half the width of the ribbon, and half its height, in metres. */
const HALF = 1.62;
const TALL = 0.36;
/** How far its ends hang below its middle. */
const ARCH = 0.2;
const ARRIVES = 1.1;
const LEAVES = 1.1;


/** The ribbon that invites the first touch, across the foot of the tree. */
export class Banner {
  readonly shape = new Container();
  private state: "away" | "here" | "leaving" = "away";
  private since = 0;

  constructor(private readonly words: string) {
    this.shape.visible = false;
  }

  /** Paints it, to be shown with its middle at a place. */
  paint(sharpness: number): Sprite {
    return paintBanner(this.words, sharpness);
  }

  show() {
    if (this.state !== "away") return;
    this.state = "here";
    this.since = 0;
  }

  /** It comes loose at one end and falls. */
  leave() {
    if (this.state !== "here") return;
    this.state = "leaving";
    this.since = 0;
  }

  draw(seconds: number, x: number, y: number) {
    this.since += seconds;
    const { shape, since, state } = this;
    shape.visible = state === "here" || (state === "leaving" && since < LEAVES);
    if (state === "here") {
      const here = 1 - (1 - Math.min(since / ARRIVES, 1)) ** 3;
      shape.alpha = here;
      shape.position.set(x, y - 0.25 * (1 - here));
      shape.rotation = 0.006 * Math.sin(since * 1.3);
      shape.scale.set(1 + 0.012 * Math.sin(since * 2.1));
    } else if (state === "leaving") {
      shape.alpha = Math.min(1, (LEAVES - since) * 3);
      shape.position.set(x, y - 2.4 * since ** 2);
      shape.rotation = -0.5 * since ** 1.5;
    }
  }
}

const archAt = (x: number) => -ARCH * (x / HALF) ** 2;

function paintBanner(words: string, sharpness: number): Sprite {
  return paint({ left: -2, right: 2, bottom: -0.85, top: 0.65 }, sharpness, (pen) => {
    pen.save();
    pen.shadowColor = "rgba(20, 6, 8, 0.6)";
    pen.shadowBlur = 0.12 * sharpness;
    pen.shadowOffsetY = 0.05 * sharpness;
    for (const side of [-1, 1]) drawTail(pen, side);
    drawRibbon(pen);
    pen.restore();
    drawRibbon(pen);
    drawWords(pen, words);
    for (const side of [-1, 1]) {
      const [x, y] = [side * (HALF - 0.06), archAt(HALF) + 0.17];
      const out = side < 0 ? Math.PI : 0;
      for (const [turn, long, color] of [[0.95, 0.3, 0x2c5c3b], [-0.35, 0.3, 0x3d7449], [2.1, 0.3, 0x336440]] as const) drawHolly(pen, x, y, long, out + side * turn, color);
      for (const [bx, by] of [[-0.04, -0.02], [0.05, 0], [0, 0.065]] as const) drawBerry(pen, x + bx, y + by, 0.045);
    }
  });
}

/** The end of the ribbon, folded behind it, with a notch. */
function drawTail(pen: Pen, side: number) {
  const inner = side * (HALF - 0.32);
  const outer = side * (HALF + 0.3);
  const low = archAt(HALF) - TALL - 0.2;
  const tail = pen.createLinearGradient(inner, 0, outer, 0);
  tail.addColorStop(0, css(mix(DEEP_RED, 0x1c0508, 0.5)));
  tail.addColorStop(0.45, css(DEEP_RED));
  tail.addColorStop(1, css(RED));
  pen.fillStyle = tail;
  pen.beginPath();
  pen.moveTo(inner, low + 0.03);
  pen.quadraticCurveTo(side * HALF, low - 0.02, outer, low - 0.05);
  pen.lineTo(outer - side * 0.17, low + TALL * 0.85);
  pen.lineTo(outer, low + TALL * 1.75);
  pen.quadraticCurveTo(side * HALF, low + TALL * 1.8, inner, low + TALL * 1.85);
  pen.fill();
}

/** The face of the ribbon: cream, with a red and a gold line along each edge. */
function drawRibbon(pen: Pen) {
  const edge = (offset: number, from: number, to: number) => {
    for (let i = 0; i <= 40; i++) {
      const x = from + ((to - from) * i) / 40;
      pen.lineTo(x, archAt(x) + offset);
    }
  };
  pen.beginPath();
  edge(TALL, -HALF, HALF);
  edge(-TALL, HALF, -HALF);
  pen.closePath();
  const face = pen.createLinearGradient(-HALF, 0, HALF, 0);
  for (const [at, color] of [[0, 0xcdb489], [0.1, 0xf3e3bd], [0.32, CREAM], [0.6, 0xfff8e4], [0.88, 0xf3e3bd], [1, 0xcdb489]] as const) face.addColorStop(at, css(color));
  pen.fillStyle = face;
  pen.fill();
  for (const side of [-1, 1]) {
    for (const [inset, wide, color] of [[0.045, 0.035, RED], [0.085, 0.012, GOLD]] as const) {
      pen.strokeStyle = css(color);
      pen.lineWidth = wide;
      pen.beginPath();
      edge(side * (TALL - inset), -HALF, HALF);
      pen.stroke();
    }
  }
}

/** The words, along the curve of the ribbon, in red with a gold shadow. */
function drawWords(pen: Pen, words: string) {
  const size = Math.min((HALF * 2 - 0.62) / lengthOf(words), 0.21);
  const at = (x: number) => ({ y: archAt(x) - size * 0.88, turn: Math.atan((-2 * ARCH * x) / HALF ** 2) });
  write(pen, words, { size, at, wide: 0.25, ink: css(GOLD), dx: 0.014, dy: -0.016 });
  write(pen, words, { size, at, wide: 0.25, ink: css(RED) });
  write(pen, words, { size, at, wide: 0.05, ink: css(0xe4574f), dx: -0.004, dy: 0.006 });
}
