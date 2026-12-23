import { Container, Sprite, type Texture } from "pixi.js";
import { FIRE } from "./layout";
import { css, mix, paint, type Pen } from "./paint";
import { between, seeded } from "./random";

const BASE = FIRE.bottom + 0.1;
/** Each flame: where it is, its height and width, how quickly it wavers, and whether it's in front of the logs. */
const FLAMES = [
  { x: -0.4, high: 0.62, wide: 0.36, speed: 3.6, front: false },
  { x: 0.38, high: 0.66, wide: 0.38, speed: 4.1, front: false },
  { x: -0.14, high: 0.95, wide: 0.48, speed: 3.1, front: false },
  { x: 0.14, high: 0.86, wide: 0.44, speed: 3.8, front: false },
  { x: -0.3, high: 0.5, wide: 0.3, speed: 5.2, front: true },
  { x: 0.02, high: 0.62, wide: 0.36, speed: 4.7, front: true },
  { x: 0.29, high: 0.46, wide: 0.28, speed: 5.8, front: true },
];
const SPARKS = 7;
const SPARK_SECONDS = 1.7;

/** The logs, and the flames that move over them. */
export class Fire {
  readonly shape = new Container();
  private readonly flames: Sprite[];
  private readonly sparks: Sprite[];

  constructor(sharpness: number) {
    const flame = paintFlame(sharpness).texture;
    const spark = paintSpark(sharpness).texture;
    const light = (texture: Texture) => {
      const sprite = new Sprite(texture);
      sprite.blendMode = "add";
      return sprite;
    };
    this.flames = FLAMES.map(() => {
      const sprite = light(flame);
      sprite.anchor.set(0.5, 1);
      return sprite;
    });
    this.sparks = Array.from({ length: SPARKS }, () => light(spark));
    this.shape.addChild(
      ...this.flames.filter((_, i) => !FLAMES[i]!.front),
      paintLogs(sharpness),
      ...this.flames.filter((_, i) => FLAMES[i]!.front),
      ...this.sparks,
    );
  }

  /** Moves the flames. `burning` is how brightly the fire burns, from 0 to 1. */
  draw(time: number, burning: number) {
    this.flames.forEach((sprite, i) => {
      const { x, high, wide, speed } = FLAMES[i]!;
      const lick = 0.5 * Math.sin(time * speed + i * 2.1) + 0.3 * Math.sin(time * speed * 2.3 + i) + 0.2 * Math.sin(time * speed * 3.7 + i * 5);
      const height = high * (0.82 + 0.2 * lick + 0.25 * burning);
      sprite.position.set(FIRE.x + x, BASE);
      // Pictures have y pointing down, so a flame that points up is flipped.
      sprite.scale.set((wide * (1 - 0.1 * lick)) / sprite.texture.width, -height / sprite.texture.height);
      sprite.skew.x = 0.16 * Math.sin(time * speed * 0.6 + i * 1.7) + 0.05 * lick;
      sprite.alpha = 0.8 + 0.2 * lick;
    });
    this.sparks.forEach((sprite, i) => {
      const age = (time / SPARK_SECONDS + i / SPARKS) % 1;
      const flight = Math.floor(time / SPARK_SECONDS + i / SPARKS);
      const start = ((flight * 0.618 + i * 0.37) % 1) - 0.5;
      sprite.position.set(FIRE.x + start * 0.8 + 0.05 * Math.sin(time * 5 + i * 3), BASE + 0.25 + age * 0.75);
      sprite.scale.set(0.02 / sprite.texture.width);
      sprite.alpha = (flight * 7 + i) % 3 === 0 ? (1 - age) ** 1.5 : 0;
    });
  }
}

/** One tongue of flame, soft at its edges and brightest low in its middle. */
function paintFlame(sharpness: number): Sprite {
  return paint({ left: -0.25, right: 0.25, bottom: 0, top: 1 }, sharpness, (pen) => {
    const layers = 16;
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1);
      const size = 1 - t * 0.72;
      const color = t < 0.5 ? mix(0xb8300c, 0xff8a1f, t * 2) : mix(0xff8a1f, 0xffeaa0, (t - 0.5) * 2);
      const [wide, high, low] = [0.24 * size, 0.98 * size ** 1.15, 0.02 + t * 0.05];
      pen.fillStyle = css(color, 0.2);
      pen.beginPath();
      pen.moveTo(0.02, low + high);
      pen.bezierCurveTo(wide * 0.1, low + high * 0.62, wide * 1.25, low + high * 0.5, wide * 0.8, low + high * 0.13);
      pen.quadraticCurveTo(0, low - high * 0.08, -wide * 0.8, low + high * 0.13);
      pen.bezierCurveTo(-wide * 1.25, low + high * 0.42, -wide * 0.05, low + high * 0.55, 0.02, low + high);
      pen.fill();
    }
  });
}

const paintSpark = (sharpness: number): Sprite =>
  paint({ left: -0.02, right: 0.02, bottom: -0.02, top: 0.02 }, sharpness, (pen) => {
    pen.fillStyle = "#ffcf70";
    pen.beginPath();
    pen.arc(0, 0, 0.018, 0, Math.PI * 2);
    pen.fill();
  });

/** Three logs on iron dogs, over a bed of embers. */
function paintLogs(sharpness: number): Sprite {
  const { x, bottom, width } = FIRE;
  const random = seeded(83);
  return paint({ left: x - width / 2, right: x + width / 2, bottom, top: bottom + 0.6 }, sharpness, (pen) => {
    for (let i = 0; i < 90; i++) {
      const ex = x + between(random, -0.52, 0.52);
      const hot = random();
      pen.fillStyle = css(mix(0x4a1c12, hot > 0.6 ? 0xffb04a : 0xd9481a, hot), 0.95);
      pen.beginPath();
      pen.ellipse(ex, bottom + between(random, 0.005, 0.075), between(random, 0.015, 0.05), between(random, 0.01, 0.026), 0, 0, Math.PI * 2);
      pen.fill();
    }
    log(pen, x - 0.05, bottom + 0.15, 1.06, 0.085, 0.03, random);
    log(pen, x + 0.02, bottom + 0.29, 0.86, 0.072, -0.09, random);
    for (const side of [-0.5, 0.5]) {
      const iron = pen.createLinearGradient(x + side - 0.03, 0, x + side + 0.03, 0);
      iron.addColorStop(0, "#8b8078");
      iron.addColorStop(0.5, "#3b3432");
      iron.addColorStop(1, "#151111");
      pen.fillStyle = iron;
      pen.fillRect(x + side - 0.02, bottom, 0.04, 0.36);
      pen.fillRect(x + side - 0.07, bottom, 0.14, 0.035);
      pen.beginPath();
      pen.arc(x + side, bottom + 0.4, 0.05, 0, Math.PI * 2);
      pen.fillStyle = "#c99537";
      pen.fill();
      pen.beginPath();
      pen.arc(x + side - 0.015, bottom + 0.415, 0.016, 0, Math.PI * 2);
      pen.fillStyle = "#fff0c0";
      pen.fill();
    }
  });
}

/** A log with rough bark, glowing underneath, and its cut end showing. */
function log(pen: Pen, x: number, y: number, long: number, thick: number, angle: number, random: () => number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  const bark = pen.createLinearGradient(0, thick, 0, -thick);
  bark.addColorStop(0, "#5b4033");
  bark.addColorStop(0.5, "#33211b");
  bark.addColorStop(0.8, "#7a2a10");
  bark.addColorStop(1, "#f0782a");
  pen.fillStyle = bark;
  pen.beginPath();
  pen.roundRect(-long / 2, -thick, long, thick * 2, thick * 0.8);
  pen.fill();
  for (let i = 0; i < 46; i++) {
    const [lx, ly] = [between(random, -long / 2 + 0.04, long / 2 - 0.1), between(random, -thick, thick) * 0.85];
    pen.strokeStyle = css(ly < -thick * 0.3 ? 0xff9a3c : random() < 0.5 ? 0x1a0f0c : 0x8d6a52, between(random, 0.3, 0.75));
    pen.lineWidth = between(random, 0.004, 0.012);
    pen.beginPath();
    pen.moveTo(lx, ly);
    pen.lineTo(lx + between(random, 0.03, 0.1), ly + between(random, -0.012, 0.012));
    pen.stroke();
  }
  for (const [size, color] of [[1, 0x4a2c1c], [0.82, 0xc08a55], [0.55, 0x9a6638], [0.45, 0xc99763], [0.2, 0x8a5830]] as const) {
    pen.fillStyle = css(color);
    pen.beginPath();
    pen.ellipse(long / 2 - 0.02, 0, thick * 0.55 * size, thick * size, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
}
