import { Container, Sprite } from "pixi.js";
import { windowPlace } from "./layout";
import { around, css, mix, paint, softCircle, type Area, type Pen } from "./paint";
import { between, seeded } from "./random";
import type { Wind } from "./wind";

/** What can be seen through the window, for a room of a height. */
const viewArea = (height: number): Area => {
  const { left, right, bottom, top } = windowPlace(height);
  return { left, right, bottom, top };
};

/** The top of the snow, at a place across the window. */
function hill(x: number, height: number): number {
  const { bottom, top } = windowPlace(height);
  return bottom + 0.2 + (top - bottom) * 0.27 + 0.14 * Math.sin(x * 1.3 + 3.6) + 0.05 * Math.sin(x * 3.1);
}

/** The middle of the bottom of the cottage. */
export const cottagePlace = (height: number) => ({ x: -2.02, y: hill(-2.02, height) - 0.09 });
/** The cottage's two windows, from there. */
const PANES = [-0.15, 0.06].map((x) => ({ x, y: 0.09, size: 0.09 }));

function streaks(pen: Pen, { left, right, bottom, top }: Area, count: number, strength: number, random: () => number) {
  for (let i = 0; i < count; i++) {
    const [x, y] = [between(random, left - 0.3, right), between(random, bottom, top)];
    pen.strokeStyle = css(random() < 0.5 ? 0xffffff : 0xb9bccb, between(random, 0.3, 1) * strength);
    pen.lineWidth = between(random, 0.03, 0.11);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + 0.2, y + between(random, -0.05, 0.05), x + between(random, 0.25, 0.6), y + between(random, -0.04, 0.04));
    pen.stroke();
  }
}

/** The sky at the horizon, in white, to be coloured for the time of day. */
export function paintSky(height: number, sharpness: number): Sprite {
  const area = viewArea(height);
  return paint(area, sharpness / 2, (pen) => {
    pen.fillStyle = "#f6f6f6";
    pen.fillRect(area.left, area.bottom, area.right - area.left, area.top - area.bottom);
    streaks(pen, area, 420, 0.3, seeded(11));
  });
}

/** The sky high up, in white, which fades out towards the horizon. */
export function paintHighSky(height: number, sharpness: number): Sprite {
  const area = viewArea(height);
  const low = hill(0, height);
  return paint(area, sharpness / 2, (pen) => {
    const fade = pen.createLinearGradient(0, area.top, 0, low);
    fade.addColorStop(0, "rgba(246, 246, 246, 1)");
    fade.addColorStop(0.45, "rgba(246, 246, 246, 0.72)");
    fade.addColorStop(1, "rgba(246, 246, 246, 0)");
    pen.fillStyle = fade;
    pen.fillRect(area.left, area.bottom, area.right - area.left, area.top - area.bottom);
  });
}

/** Hills under snow, with fir trees and a cottage, to be coloured for the time of day. */
export function paintHills(height: number, sharpness: number): Sprite {
  const random = seeded(12);
  const area = viewArea(height);
  const { left, right, bottom } = area;
  return paint(area, sharpness, (pen) => {
    const slope = (lift: number, fill: string | CanvasGradient) => {
      pen.fillStyle = fill;
      pen.beginPath();
      pen.moveTo(left, bottom);
      for (let x = left; x <= right + 0.1; x += 0.1) pen.lineTo(x, hill(x * (lift ? 0.8 : 1) + lift * 4, height) + lift);
      pen.lineTo(right, bottom);
      pen.fill();
    };
    slope(0.32, "#c3cbdd");
    for (let i = 0; i < 26; i++) {
      const x = left + ((i + random()) / 26) * (right - left);
      drawFir(pen, x, hill(x * 0.8 + 1.28, height) + 0.26, between(random, 0.16, 0.32), 0x8d9db0, random);
    }
    const low = hill(0, height);
    const snow = pen.createLinearGradient(0, low + 0.1, 0, bottom);
    snow.addColorStop(0, "#ffffff");
    snow.addColorStop(1, "#c9d2e6");
    slope(0, snow);
    for (let i = 0; i < 120; i++) {
      const x = between(random, left, right);
      const y = hill(x, height) - 0.08 - random() * (low - bottom);
      pen.strokeStyle = css(random() < 0.45 ? 0xffffff : 0xb4c0dc, between(random, 0.15, 0.4));
      pen.lineWidth = between(random, 0.02, 0.06);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + 0.2, y + 0.04, x + between(random, 0.3, 0.6), y - 0.03);
      pen.stroke();
    }
    for (const [x, tall] of [[-2.42, 0.75], [-1.62, 0.55], [-1.25, 0.8], [-0.6, 0.5], [0.4, 0.62], [1.15, 0.85], [1.72, 0.6], [2.02, 0.95], [2.36, 0.7]] as const) {
      drawFir(pen, x, hill(x, height) - 0.1, tall, 0x4d6670, random);
    }
    drawCottage(pen, height);
  });
}

function drawFir(pen: Pen, x: number, y: number, tall: number, color: number, random: () => number) {
  pen.strokeStyle = css(mix(color, 0x3a2a20, 0.5));
  pen.lineWidth = tall * 0.05;
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x, y + tall * 0.2);
  pen.stroke();
  for (let tier = 0; tier < 5; tier++) {
    const wide = tall * 0.25 * (1 - tier * 0.17) * between(random, 0.85, 1.1);
    const base = y + tall * (0.1 + tier * 0.16);
    const peak = base + tall * 0.3;
    pen.fillStyle = css(mix(color, 0x9fb4bd, tier * 0.06));
    pen.beginPath();
    pen.moveTo(x - wide, base);
    pen.quadraticCurveTo(x, base + tall * 0.05, x + wide, base);
    pen.lineTo(x, peak);
    pen.fill();
    pen.fillStyle = css(0xffffff, 0.85);
    pen.beginPath();
    pen.moveTo(x - wide * 0.9, base + tall * 0.02);
    pen.quadraticCurveTo(x - wide * 0.3, base + tall * 0.1, x, peak);
    pen.quadraticCurveTo(x - wide * 0.45, base + tall * 0.17, x - wide * 0.9, base + tall * 0.02);
    pen.fill();
  }
}

function drawCottage(pen: Pen, height: number) {
  const { x, y } = cottagePlace(height);
  pen.fillStyle = "#8a5f58";
  pen.fillRect(x - 0.24, y, 0.48, 0.25);
  pen.fillStyle = "#6f4a48";
  pen.fillRect(x + 0.09, y + 0.3, 0.08, 0.2);
  pen.fillStyle = "#ffffff";
  pen.fillRect(x + 0.075, y + 0.49, 0.11, 0.03);
  pen.beginPath();
  pen.moveTo(x - 0.32, y + 0.2);
  pen.quadraticCurveTo(x - 0.15, y + 0.42, x, y + 0.47);
  pen.quadraticCurveTo(x + 0.15, y + 0.42, x + 0.32, y + 0.2);
  pen.quadraticCurveTo(x, y + 0.29, x - 0.32, y + 0.2);
  pen.fill();
  pen.fillStyle = "#4a3b48";
  for (const pane of PANES) pen.fillRect(x + pane.x, y + pane.y, pane.size, pane.size);
}

/** The cottage's windows, lit, and the smoke of its chimney. */
export function paintCottageLight(height: number, sharpness: number): Sprite {
  const { x, y } = cottagePlace(height);
  return paint({ left: x - 0.6, right: x + 0.6, bottom: y - 0.3, top: y + 0.9 }, sharpness, (pen) => {
    const glow = pen.createRadialGradient(x, y + 0.08, 0, x, y + 0.08, 0.55);
    glow.addColorStop(0, css(0xffb95c, 0.5));
    glow.addColorStop(1, css(0xffb95c, 0));
    pen.fillStyle = glow;
    pen.fillRect(x - 0.6, y - 0.3, 1.2, 1);
    for (const pane of PANES) {
      pen.fillStyle = "#ffe08c";
      pen.fillRect(x + pane.x, y + pane.y, pane.size, pane.size);
      pen.strokeStyle = "#9a5b2c";
      pen.lineWidth = 0.01;
      pen.beginPath();
      pen.moveTo(x + pane.x + pane.size / 2, y + pane.y);
      pen.lineTo(x + pane.x + pane.size / 2, y + pane.y + pane.size);
      pen.stroke();
    }
  });
}

export function paintSun(sharpness: number): Sprite {
  return paint(around(0.3), sharpness, (pen) => {
    const disc = pen.createRadialGradient(0, 0, 0, 0, 0, 0.3);
    disc.addColorStop(0, "#fffdf0");
    disc.addColorStop(0.55, "#fff0b8");
    disc.addColorStop(0.68, "rgba(255, 226, 150, 0.45)");
    disc.addColorStop(1, "rgba(255, 220, 140, 0)");
    pen.fillStyle = disc;
    pen.fillRect(-0.3, -0.3, 0.6, 0.6);
  });
}

export function paintMoon(sharpness: number): Sprite {
  return paint(around(0.22), sharpness, (pen) => {
    pen.beginPath();
    pen.arc(0, 0, 0.19, 0, Math.PI * 2);
    pen.fillStyle = "#fbf6e2";
    pen.fill();
    pen.clip();
    for (const [x, y, size] of [[-0.06, 0.06, 0.055], [0.03, 0.09, 0.03], [0.05, -0.02, 0.05], [-0.05, -0.07, 0.04], [0.09, -0.1, 0.025]] as const) {
      pen.fillStyle = "rgba(196, 192, 180, 0.45)";
      pen.beginPath();
      pen.ellipse(x, y, size, size * 0.8, 0.4, 0, Math.PI * 2);
      pen.fill();
    }
    const edge = pen.createRadialGradient(-0.05, 0.05, 0.08, 0, 0, 0.2);
    edge.addColorStop(0, "rgba(150, 150, 170, 0)");
    edge.addColorStop(1, "rgba(150, 150, 170, 0.45)");
    pen.fillStyle = edge;
    pen.fillRect(-0.2, -0.2, 0.4, 0.4);
  });
}

/** Stars over the hills. */
export function paintStars(height: number, sharpness: number): Sprite {
  const random = seeded(17);
  const area = viewArea(height);
  return paint(area, sharpness, (pen) => {
    for (let i = 0; i < 110; i++) {
      const x = between(random, area.left, area.right);
      const y = between(random, hill(x, height) + 0.5, area.top);
      const size = 0.006 + random() ** 4 * 0.017;
      pen.fillStyle = css([0xffffff, 0xfff0cc, 0xd5e2ff][i % 3]!, between(random, 0.55, 1));
      pen.beginPath();
      pen.arc(x, y, size, 0, Math.PI * 2);
      pen.fill();
    }
  });
}

interface Flake {
  sprite: Sprite;
  x: number;
  y: number;
  size: number;
  fall: number;
  /** Whether it's only in the air during a gust. */
  isBlown: boolean;
}

/** Powder that a gust lifts off the hills. */
interface Wisp {
  sprite: Sprite;
  x: number;
  /** How far above the snow it is. */
  above: number;
  wide: number;
}

/** How far outside the window the snow goes before it comes round to the other side, in metres. */
const MARGIN = 0.15;
const WISPS = 16;

/** Snow that falls past the window on the wind, in white, to be coloured for the time of day. */
export class Snowfall {
  readonly shape = new Container();
  private readonly area: Area;
  private readonly flakes: Flake[];
  private readonly wisps: Wisp[];
  private time = 0;

  constructor(
    private readonly height: number,
    sharpness: number,
  ) {
    const { left, right, bottom, top } = viewArea(height);
    this.area = { left: left - MARGIN, right: right + MARGIN, bottom: bottom - MARGIN, top: top + MARGIN };
    const random = seeded(19);
    const { texture } = softCircle(Math.max(sharpness * 0.05, 8), 0xffffff);
    const add = () => {
      const sprite = this.shape.addChild(new Sprite(texture));
      sprite.anchor.set(0.5);
      return sprite;
    };
    this.wisps = Array.from({ length: WISPS }, () => ({
      sprite: add(),
      x: between(random, left, right),
      above: between(random, -0.3, 0.12),
      wide: between(random, 0.7, 1.5),
    }));
    this.flakes = Array.from({ length: Math.round((right - left) * (top - bottom) * 8) }, (_, i) => {
      const size = between(random, 0.03, 0.075);
      return { sprite: add(), x: between(random, left, right), y: between(random, bottom, top), size, fall: 0.1 + size * 3.2, isBlown: i % 8 > 4 };
    });
  }

  draw(seconds: number, wind: Wind) {
    this.time += seconds;
    const { time } = this;
    const { left, right, bottom, top } = this.area;
    this.flakes.forEach((flake, i) => {
      const { sprite, size, fall, isBlown } = flake;
      const gust = wind.gusting(flake.x - left);
      // The larger ones are nearer, so they pass faster. A gust tumbles them all up and down.
      const near = 0.55 + size * 9;
      const vx = wind.speed(flake.x - left) * near + 0.056 * Math.cos(time * 0.8 + i);
      const vy = -fall * (1 + 0.5 * gust) + 0.75 * gust * Math.sin(time * 3.1 + i * 1.7 + flake.x * 1.4);
      flake.x = wrap(flake.x + vx * seconds, left, right);
      flake.y = wrap(flake.y + vy * seconds, bottom, top);
      sprite.position.set(flake.x, flake.y);
      const width = size / sprite.texture.width;
      sprite.scale.set(width * (1 + 1.6 * gust), width * (1 - 0.25 * gust));
      sprite.rotation = Math.atan2(vy, vx) * Math.min(gust * 3, 1);
      sprite.alpha = isBlown ? Math.min(gust * 1.6, 1) : 1;
    });
    for (const wisp of this.wisps) {
      const { sprite, above, wide } = wisp;
      const gust = wind.gusting(wisp.x - left);
      wisp.x = wrap(wisp.x + wind.speed(wisp.x - left) * 1.15 * seconds, left - wide / 2, right + wide / 2);
      sprite.position.set(wisp.x, hill(wisp.x, this.height) + above + 0.12 * gust);
      sprite.scale.set((wide * (0.7 + 0.5 * gust)) / sprite.texture.width, (0.2 * (0.6 + 0.8 * gust)) / sprite.texture.width);
      sprite.alpha = 0.6 * gust;
    }
  }
}

/** Brings a number that has gone past either end back in at the other. */
function wrap(value: number, least: number, most: number): number {
  const span = most - least;
  return least + ((((value - least) % span) + span) % span);
}
