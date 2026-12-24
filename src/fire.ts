import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { Hearth, PILE } from "./hearth";
import { FIRE } from "./layout";
import { around, clamp, css, mix, paint, softCircle, type Pen } from "./paint";
import { between, seeded } from "./random";
import { drawForm, drawLine, drawOval, shadowed } from "./strokes";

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
/** The flames that only a fire with more logs on it has. */
const TALLER = [
  { x: -0.27, high: 1.05, wide: 0.44, speed: 3.3, front: false },
  { x: 0.28, high: 1.12, wide: 0.46, speed: 3.7, front: false },
  { x: 0.02, high: 1.2, wide: 0.52, speed: 2.9, front: false },
  { x: -0.46, high: 0.6, wide: 0.32, speed: 4.4, front: false },
  { x: 0.47, high: 0.58, wide: 0.32, speed: 4.9, front: false },
  { x: -0.16, high: 0.66, wide: 0.34, speed: 5.5, front: true },
  { x: 0.18, high: 0.62, wide: 0.34, speed: 5, front: true },
];
const SPARKS = 7;
const SPARK_SECONDS = 1.7;
/** A log's length and half its thickness. */
const LOG = { long: 0.56, thick: 0.068 };
const CHARRED = 0x4a2a22;

/** The logs, and the flames that move over them. */
export class Fire {
  readonly shape = new Container();
  /** Holds what's in the fire, between the logs and the flames in front. */
  readonly inside = new Container();
  private readonly flames: Sprite[];
  private readonly taller: Sprite[];
  private readonly sparks: Sprite[];
  private readonly loose: Container;
  private readonly pile: Container[];
  private readonly thrown: Sprite[] = [];
  private readonly smoke: Sprite[];
  /** Hides what's behind the stones above the opening and beside it. */
  private readonly opening = new Container();
  private readonly spark: Texture;

  constructor(sharpness: number) {
    const flame = paintFlame(sharpness).texture;
    this.spark = paintSpark(sharpness).texture;
    const tongue = () => {
      const sprite = light(flame);
      sprite.anchor.set(0.5, 1);
      return sprite;
    };
    this.flames = FLAMES.map(tongue);
    this.taller = TALLER.map(tongue);
    this.sparks = Array.from({ length: SPARKS }, () => light(this.spark));
    this.loose = new Container({ x: FIRE.x + 0.02, y: FIRE.bottom + 0.29 });
    this.loose.addChild(paintLooseLog(sharpness));
    const log = paintLog(sharpness);
    this.pile = PILE.map(({ x, y, angle }) => {
      const place = new Container({ x: FIRE.x + x, y: FIRE.bottom + y, rotation: angle });
      const sprite = place.addChild(new Sprite(log.texture));
      sprite.anchor.set(0.5);
      sprite.scale.copyFrom(log.scale);
      return place;
    });
    log.destroy();

    const { x, bottom, width, height } = FIRE;
    const mask = new Graphics().rect(x - width / 2, bottom, width, height).fill(0xffffff);
    this.opening.mask = mask;
    this.opening.addChild(
      ...this.flames.filter((_, i) => !FLAMES[i]!.front),
      ...this.taller.filter((_, i) => !TALLER[i]!.front),
      paintEmbers(sharpness),
      this.loose,
      ...this.pile,
      paintDogs(sharpness),
      this.inside,
      ...this.flames.filter((_, i) => FLAMES[i]!.front),
      ...this.taller.filter((_, i) => TALLER[i]!.front),
      ...this.sparks,
    );
    const puff = softCircle(48, 0x15100f);
    puff.anchor.set(0.5);
    this.smoke = [puff];
    this.shape.addChild(mask, this.opening, puff);
  }

  /** Moves the flames, the logs, and what flies out of them. */
  draw(hearth: Hearth) {
    const { time, burning, heat, flare, duck, draft } = hearth;
    const height = (0.25 * burning + 0.12 * heat + 0.22 * flare + 0.45 * draft) * (1 - duck);
    const lick = (sprite: Sprite, { x, high, wide, speed }: (typeof FLAMES)[number], i: number, size: number) => {
      const wave = 0.5 * Math.sin(time * speed + i * 2.1) + 0.3 * Math.sin(time * speed * 2.3 + i) + 0.2 * Math.sin(time * speed * 3.7 + i * 5);
      const tall = high * (0.82 + 0.2 * wave + height) * (1 - 0.65 * duck) * size;
      sprite.position.set(FIRE.x + x, BASE);
      // Pictures have y pointing down, so a flame that points up is flipped.
      sprite.scale.set((wide * (1 - 0.1 * wave) * (1 + 0.12 * heat + 0.15 * flare - 0.14 * draft)) / sprite.texture.width, -tall / sprite.texture.height);
      // A draft pulls the flames straight up.
      sprite.skew.x = (0.16 * Math.sin(time * speed * 0.6 + i * 1.7) + 0.05 * wave) * (1 - 0.5 * draft);
      sprite.alpha = 0.8 + 0.2 * wave;
    };
    this.flames.forEach((sprite, i) => lick(sprite, FLAMES[i]!, i, 1));
    this.taller.forEach((sprite, i) => {
      // They come up one after another as it gets hotter, and all together for a moment as it flares or the wind draws on it.
      const size = clamp(heat * 1.7 - i * 0.1 + flare * 0.55 + draft * 0.4);
      sprite.visible = size > 0.02;
      lick(sprite, TALLER[i]!, i + FLAMES.length, size);
      sprite.alpha *= Math.min(size * 2, 1);
    });
    this.loose.rotation = hearth.lean;
    this.pile.forEach((place, i) => {
      const log = hearth.logs.find((one) => one.place === i);
      place.visible = log !== undefined;
      if (!log) return;
      const left = Hearth.left(log.age);
      place.scale.set(0.72 + 0.28 * left, 0.5 + 0.5 * left);
      place.alpha = Math.min(left * 12, 1);
      place.children[0]!.tint = mix(CHARRED, 0xffffff, left ** 3);
    });
    this.sparks.forEach((sprite, i) => {
      const age = (time / SPARK_SECONDS + i / SPARKS) % 1;
      const flight = Math.floor(time / SPARK_SECONDS + i / SPARKS);
      const start = ((flight * 0.618 + i * 0.37) % 1) - 0.5;
      sprite.position.set(FIRE.x + start * 0.8 + 0.05 * Math.sin(time * 5 + i * 3), BASE + 0.25 + age * 0.75);
      sprite.scale.set(0.02 / sprite.texture.width);
      sprite.alpha = (flight * 7 + i) % 3 === 0 ? (1 - age) ** 1.5 : 0;
    });
    this.fly(hearth);
  }

  /** Moves the sparks up the chimney, and the soot out into the room. */
  private fly({ sparks, puffs }: Hearth) {
    while (this.thrown.length < sparks.length) this.thrown.push(this.opening.addChild(light(this.spark)));
    this.thrown.forEach((sprite, i) => {
      const spark = sparks[i];
      sprite.visible = spark !== undefined && spark.age > 0;
      if (!spark) return;
      sprite.position.set(spark.x, spark.y);
      sprite.scale.set((0.034 * (1 - 0.6 * clamp(spark.age / spark.lasts))) / sprite.texture.width);
      sprite.alpha = 1 - clamp(spark.age / spark.lasts) ** 2;
    });
    while (this.smoke.length < puffs.length) {
      const sprite = new Sprite(this.smoke[0]!.texture);
      sprite.anchor.set(0.5);
      this.smoke.push(this.shape.addChild(sprite));
    }
    this.smoke.forEach((sprite, i) => {
      const puff = puffs[i];
      sprite.visible = puff !== undefined;
      if (!puff) return;
      const part = puff.age / puff.lasts;
      sprite.position.set(puff.x, puff.y);
      sprite.scale.set((puff.size * (1 + 1.4 * part)) / sprite.texture.width);
      sprite.alpha = 0.75 * (1 - part) ** 1.3;
    });
  }
}

function light(texture: Texture): Sprite {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.blendMode = "add";
  return sprite;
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

const HOLDER = { left: FIRE.x - FIRE.width / 2, right: FIRE.x + FIRE.width / 2, bottom: FIRE.bottom, top: FIRE.bottom + 0.6 };

/** A bed of embers, with the largest log on it. */
function paintEmbers(sharpness: number): Sprite {
  const { x, bottom } = FIRE;
  const random = seeded(83);
  return paint(HOLDER, sharpness, (pen) => {
    for (let i = 0; i < 90; i++) {
      const ex = x + between(random, -0.52, 0.52);
      const hot = random();
      pen.fillStyle = css(mix(0x4a1c12, hot > 0.6 ? 0xffb04a : 0xd9481a, hot), 0.95);
      pen.beginPath();
      pen.ellipse(ex, bottom + between(random, 0.005, 0.075), between(random, 0.015, 0.05), between(random, 0.01, 0.026), 0, 0, Math.PI * 2);
      pen.fill();
    }
    log(pen, x - 0.05, bottom + 0.15, 1.06, 0.085, 0.03, random);
  });
}

/** The log on top, which shifts when the fire is poked, around its middle. */
const paintLooseLog = (sharpness: number): Sprite => paint(around(0.5), sharpness, (pen) => log(pen, 0, 0, 0.86, 0.072, -0.09, seeded(84)));

/** The iron dogs that hold the logs. */
function paintDogs(sharpness: number): Sprite {
  const { x, bottom } = FIRE;
  return paint(HOLDER, sharpness, (pen) => {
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

/** A split log from the basket, around its middle. */
export function paintLog(sharpness: number): Sprite {
  const { long, thick } = LOG;
  const random = seeded(179);
  return paint(around(long / 2 + 0.04), sharpness, (pen) => {
    const bark = new Path2D();
    bark.roundRect(-long / 2, -thick, long, thick * 2, thick * 0.6);
    shadowed(pen, sharpness, 0.03, 0.005, -0.015, () => {
      pen.fillStyle = css(0x6f4a30);
      pen.fill(bark);
    });
    drawForm(pen, bark, 0x74503a, [-long / 2, -thick, long, thick * 2], random, { strokes: 70, angle: 0, light: 0.45 });
    // The pale side it was split along.
    drawLine(pen, `M${-long / 2 + 0.05} ${thick * 0.42} L${long / 2 - 0.05} ${thick * 0.34}`, 0xd9ab70, thick * 0.55, 0.85);
    drawLine(pen, `M${-long / 2 + 0.07} ${thick * 0.5} L${long / 2 - 0.09} ${thick * 0.42}`, 0xf3d29c, thick * 0.12, 0.8);
    for (const [size, color] of [[1, 0x4a2c1c], [0.84, 0xd9ab70], [0.58, 0xb07c48], [0.48, 0xdcb078], [0.2, 0x9a6638]] as const) {
      drawOval(pen, color, long / 2 - 0.02, 0, thick * 0.55 * size, thick * size);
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
