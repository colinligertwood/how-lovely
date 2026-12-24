import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { PIECES } from "./layout";
import { lengthOf, write } from "./lettering";
import { paintBulb, paintOrnament } from "./ornaments";
import { around, clamp, css, paint, softCircle, type Pen } from "./paint";
import { between, seeded } from "./random";
import { drawSpray } from "./tree";
import { drawBerry, drawBow } from "./trimmings";

const WORDS = "How lovely.";
const SIZE = 0.28;
const HALF = (lengthOf(WORDS) * SIZE) / 2;
/** Everything's width, in metres. */
export const REWARD_WIDTH = 4.3;
/** The words are written above this height, and the flourish under them is below it. */
const LINE = -0.075;

/** When each part happens, in seconds. */
const GARLAND = 0.9;
const WRITE = { from: 0.7, to: 2.9 };
const FLOURISH = { from: 2.8, to: 3.7 };
const LASTS = 11.3;
const FADE = 1.4;

const LIGHTS = [0xe5281f, 0xffb21f, 0x2a63e0, 0x1fa04c];
const SPARKLES = 46;

interface Sparkle {
  sprite: Sprite;
  x: number;
  y: number;
  size: number;
  /** When it first shines, and how long it takes to come and go. */
  from: number;
  lasts: number;
}

const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
const during = (time: number, { from, to }: { from: number; to: number }) => clamp((time - from) / (to - from));

/** What a finished tree is given: gilded words, written over a garland between two bells, in a fall of gold. */
export class Reward {
  readonly shape = new Container();
  private readonly mask = new Graphics();
  private garland = new Container();
  private bells: Container[] = [];
  private shine: Sprite | null = null;
  private tip: Sprite | null = null;
  private sparkles: Sparkle[] = [];
  private since = Infinity;

  constructor() {
    this.shape.visible = false;
  }

  /** How brightly it makes the tree's lights shimmer, from 0 to 1. */
  get glow(): number {
    return clamp(this.since / 2) * clamp((LASTS + FADE - this.since) / FADE);
  }

  /** Whether it's there, and not yet fading away. */
  get isShown(): boolean {
    return this.since < LASTS;
  }

  show() {
    this.since = 0;
  }

  /** It fades away, if it's there. */
  leave() {
    if (this.since < LASTS) this.since = LASTS;
  }

  /** Paints it. Whatever was painted before has to be destroyed first. */
  paint(sharpness: number) {
    this.mask.removeFromParent();
    const shade = softCircle(32, 0x140508, 0.8);
    shade.anchor.set(0.5);
    shade.position.set(0, 0.05);
    shade.width = 5.4;
    shade.height = 2.7;
    this.garland = new Container();
    this.garland.addChild(paintGarland(sharpness), ...fairyLights(sharpness));
    this.bells = [-1, 1].map((side) => hangBell(side, sharpness));
    const words = paintWords(sharpness);
    words.mask = this.mask;
    const shine = softCircle(48, 0xffc860);
    shine.anchor.set(0.5);
    shine.blendMode = "add";
    this.shine = shine;
    const twinkle = paintTwinkle(sharpness).texture;
    this.tip = twinkling(twinkle);
    const random = seeded(97);
    this.sparkles = Array.from({ length: SPARKLES }, (_, i) => ({
      sprite: twinkling(twinkle),
      x: between(random, -2.1, 2.1),
      y: between(random, -0.6, i % 3 ? 1.1 : 4.6),
      size: 0.1 + random() ** 2 * 0.26,
      from: between(random, FLOURISH.to - 0.6, FLOURISH.to + 2.4),
      lasts: between(random, 1.5, 2.9),
    }));
    this.shape.addChild(shade, this.garland, ...this.bells, words, this.mask, shine, ...this.sparkles.map(({ sprite }) => sprite), this.tip);
  }

  draw(seconds: number, x: number, y: number, scale: number) {
    const { shape } = this;
    this.since += seconds;
    const t = this.since;
    shape.visible = t < LASTS + FADE;
    if (!shape.visible) return;
    shape.alpha = Math.min(clamp(t / 0.6), clamp((LASTS + FADE - t) / FADE));
    shape.position.set(x, y);
    shape.scale.set(scale);
    shape.rotation = 0.035;

    const grown = ease(t / GARLAND);
    this.garland.scale.set(0.25 + 0.75 * grown, 0.6 + 0.4 * grown);
    this.bells.forEach((bell, i) => {
      const side = i === 0 ? -1 : 1;
      bell.position.x = side * 1.92 * (0.3 + 0.7 * grown);
      bell.rotation = side * 0.42 * Math.sin(t * 5.2) * Math.exp(-t * 0.28);
    });
    this.reveal(t);
    this.sparkles.forEach((sparkle) => this.twinkle(sparkle, t));
    if (this.shine) {
      const gleam = ease((t - WRITE.to) / 1.2) * (0.3 + 0.06 * Math.sin(t * 1.7));
      this.shine.alpha = gleam;
      this.shine.width = 4.6;
      this.shine.height = 1.7;
      this.shine.position.set(0, 0.2);
    }
  }

  /** Uncovers the words from left to right, then the flourish from right to left, with a spark where the pen would be. */
  private reveal(t: number) {
    const [written, flourished] = [during(t, WRITE), during(t, FLOURISH)];
    const [left, right] = [-HALF - 0.5, HALF + 0.5];
    const front = left + (right - left) * written;
    const back = right - (right - left) * ease(flourished);
    this.mask.clear();
    this.mask.poly([left, LINE, front, LINE, front + 0.24, 1, left, 1]).fill(0xffffff);
    if (flourished > 0) this.mask.poly([back, -0.7, right, -0.7, right, LINE, back, LINE]).fill(0xffffff);
    const { tip } = this;
    if (!tip) return;
    const writing = written > 0 && written < 1;
    const sweeping = !writing && flourished > 0 && flourished < 1;
    tip.visible = writing || sweeping;
    tip.position.set(writing ? front : back, writing ? 0.2 + 0.2 * Math.sin(t * 17) : -0.25);
    setSize(tip, 0.42 + 0.1 * Math.sin(t * 23));
    tip.rotation = t * 1.5;
  }

  private twinkle({ sprite, x, y, size, from, lasts }: Sparkle, t: number) {
    const shining = Math.max(0, t - from);
    const part = (shining % lasts) / lasts;
    const round = Math.floor(shining / lasts);
    sprite.visible = t > from;
    sprite.alpha = Math.sin(part * Math.PI) ** 2;
    sprite.position.set(x + 0.3 * Math.sin(round * 2.4 + x * 5), y - 0.25 * part);
    setSize(sprite, size * (0.6 + 0.4 * Math.sin(part * Math.PI)));
    sprite.rotation = x + part * 0.6;
  }
}

function setSize(sprite: Sprite, size: number) {
  sprite.scale.set(size / sprite.texture.width);
}

function twinkling(texture: Texture): Sprite {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.blendMode = "add";
  return sprite;
}

/** The words in gold leaf, raised from deep red, with a cream edge. */
function paintWords(sharpness: number): Sprite {
  return paint({ left: -HALF - 0.5, right: HALF + 0.5, bottom: -0.65, top: 0.9 }, sharpness * 1.35, (pen) => {
    const layer = (wide: number, ink: string | CanvasGradient, dx = 0, dy = 0) => write(pen, WORDS, { size: SIZE, wide, ink, dx, dy });
    pen.save();
    pen.shadowColor = "rgba(10, 2, 4, 0.8)";
    pen.shadowBlur = 0.12 * sharpness;
    layer(0.42, css(0x4a0a12), 0.05, -0.06);
    pen.restore();
    for (let i = 8; i > 0; i--) layer(0.42, css(i > 6 ? 0x4a0a12 : 0x8c1520), i * 0.006, -i * 0.0072);
    layer(0.42, css(0xfff3d2));
    layer(0.33, css(0xa81d28));
    const gold = pen.createLinearGradient(0, 2.1, 0, -1.2);
    for (const [at, color] of [[0, 0xfff6c8], [0.22, 0xffdc72], [0.4, 0xf0ae32], [0.5, 0xffe894], [0.62, 0xe39a22], [0.8, 0xffd768], [1, 0xc07a14]] as const) gold.addColorStop(at, css(color));
    layer(0.24, gold);
    layer(0.045, css(0xfffbe6, 0.95), -0.012, 0.014);
  });
}

/** How high the garland is, at a distance from its middle. */
const swag = (x: number) => -0.52 + 0.86 * (x / 1.95) ** 2;

/** A rope of fir, with berries and gold stars in it, and a bow at the middle. */
function paintGarland(sharpness: number): Sprite {
  const random = seeded(101);
  return paint({ left: -2.25, right: 2.25, bottom: -1.05, top: 0.75 }, sharpness, (pen) => {
    const count = 150;
    for (let i = 0; i < count * 2; i++) {
      const x = -1.95 + (3.9 * (i % count)) / count;
      const outward = x < 0 ? -1 : 1;
      const from = { x, y: swag(x) + between(random, -0.04, 0.04) };
      const to = { x: x + outward * between(random, 0.08, 0.24), y: from.y + between(random, -0.2, 0.17) };
      drawSpray(pen, { from, to, light: clamp(0.42 + between(random, -0.2, 0.3) + (i < count ? -0.15 : 0.12)), fresh: 0, needle: 0.085 }, random);
    }
    for (let i = 0; i < 13; i++) {
      const x = -1.8 + i * 0.3;
      if (Math.abs(x) < 0.2) continue;
      const y = swag(x);
      if (i % 2) for (const [bx, by] of [[-0.035, -0.03], [0.04, -0.02], [0, 0.04]] as const) drawBerry(pen, x + bx, y + by, 0.04);
    }
    drawGoldRope(pen);
    drawBow(pen, 0, swag(0) - 0.02, 0.36, 0xb8202c);
  });
}

function drawGoldRope(pen: Pen) {
  for (let i = 0; i <= 90; i++) {
    const x = -1.95 + (3.9 * i) / 90;
    drawBerry(pen, x, swag(x) + 0.06 * Math.sin(i * 0.55), 0.017, 0xe8b13a);
  }
}

function fairyLights(sharpness: number): Sprite[] {
  const glass = LIGHTS.map((color) => paintBulb(color, true, sharpness));
  return Array.from({ length: 14 }, (_, i) => {
    const painted = glass[i % glass.length]!;
    const sprite = new Sprite(painted.texture);
    sprite.scale.copyFrom(painted.scale);
    const x = -1.82 + i * 0.28;
    sprite.position.set(painted.x + x, painted.y + swag(x) - 0.05);
    return sprite;
  });
}

/** A gold bell that swings from the end of the garland. */
function hangBell(side: number, sharpness: number): Container {
  const plan = { ...PIECES.find(({ kind }) => kind === "bell")!, radius: 0.27 };
  const bell = new Container();
  const { shape } = paintOrnament(plan, 0, sharpness * 1.35);
  shape.position.y = -plan.radius - 0.05;
  bell.addChild(shape);
  bell.position.set(side * 1.92, 0.36);
  return bell;
}

/** A gold star with four long points. */
function paintTwinkle(sharpness: number): Sprite {
  return paint(around(0.2), sharpness * 1.35, (pen) => {
    const glow = pen.createRadialGradient(0, 0, 0, 0, 0, 0.12);
    glow.addColorStop(0, css(0xffd46a, 0.9));
    glow.addColorStop(1, css(0xffb840, 0));
    pen.fillStyle = glow;
    pen.fillRect(-0.2, -0.2, 0.4, 0.4);
    pen.fillStyle = css(0xfff6d8);
    pen.beginPath();
    for (let i = 0; i < 8; i++) {
      const [angle, far] = [(i * Math.PI) / 4, i % 2 ? 0.022 : 0.19];
      pen.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
    }
    pen.fill();
  });
}
