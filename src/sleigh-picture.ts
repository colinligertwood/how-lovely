import { Container, Graphics, Sprite } from "pixi.js";
import { windowPlace } from "./layout";
import { around, clamp, paint, softCircle, type Pen } from "./paint";
import type { Flight, Sleigh } from "./sleigh";
import { drawLine, drawOval } from "./strokes";

const INK = 0x060812;
const MOONLIGHT = 0xffffff;
const REINDEER = 5;
/** From one reindeer to the next, and from the last one to the middle of the sleigh, in metres. */
const APART = 0.2;
const REINS = 0.27;
const LENGTH = (REINDEER - 1) * APART + REINS + 0.17;
const DUST = 26;

interface Point {
  x: number;
  y: number;
}

/** Santa's sleigh and his reindeer, in silhouette, with a trail of gold dust. They fly past the moon. */
export class SleighPicture {
  readonly shape = new Container();
  private readonly deer: Container[];
  private readonly sleigh = new Container();
  private readonly reins = new Graphics();
  private readonly dust: Sprite[];
  private readonly area: { left: number; right: number; least: number };
  /** What the flight goes past, which stays where it was when the flight started. */
  private past: Point | null = null;

  constructor(height: number, sharpness: number) {
    const { left, right, bottom, top } = windowPlace(height);
    this.area = { left, right, least: bottom + (top - bottom) * 0.5 };
    const picture = paintReindeer(sharpness);
    this.deer = Array.from({ length: REINDEER }, () => {
      const one = new Container();
      const sprite = one.addChild(new Sprite(picture.texture));
      sprite.anchor.set(0.5);
      sprite.scale.copyFrom(picture.scale);
      return one;
    });
    picture.destroy();
    // The one in front has a red nose.
    const nose = softCircle(16, 0xff3020);
    nose.anchor.set(0.5);
    nose.position.set(0.112, 0.052);
    nose.scale.set(0.05 / nose.texture.width);
    this.deer[0]!.addChild(nose);
    this.sleigh.addChild(paintSleigh(sharpness));
    const { texture } = softCircle(16, 0xffdc8a);
    this.dust = Array.from({ length: DUST }, () => {
      const speck = new Sprite(texture);
      speck.anchor.set(0.5);
      speck.blendMode = "add";
      return speck;
    });
    this.shape.addChild(...this.dust, this.reins, ...this.deer, this.sleigh);
    this.shape.visible = false;
  }

  /** Moves them along. `moon` is where the moon is. Returns the middle of them, and how far inside the window that is, from 0 to 1, or null if they aren't there. */
  draw({ flight }: Sleigh, moon: Point, time: number): (Point & { inside: number }) | null {
    this.shape.visible = flight !== null;
    if (!flight) {
      this.past = null;
      return null;
    }
    this.past ??= { x: moon.x, y: Math.max(moon.y, this.area.least) };
    const { way } = flight;
    const { left, right } = this.area;
    const across = -0.15 + (right - left + LENGTH + 0.3) * flight.part;
    const front = way > 0 ? left + across : right - across;

    const tied = this.deer.map((one, i) => {
      const gallop = time * 10 - i * 1.2;
      const { x, y, slope } = this.path(front - way * i * APART, flight);
      one.position.set(x, y + 0.009 * Math.cos(gallop));
      one.rotation = slope + way * 0.12 * Math.sin(gallop);
      one.scale.x = way;
      return { x, y: one.y + 0.012 };
    });
    const seat = this.path(front - way * ((REINDEER - 1) * APART + REINS), flight);
    this.sleigh.position.set(seat.x, seat.y - 0.02);
    this.sleigh.rotation = seat.slope + way * 0.03 * Math.sin(time * 3);
    this.sleigh.scale.x = way;
    this.reins.clear();
    this.reins.poly([...tied, { x: seat.x + way * 0.07, y: seat.y + 0.075 }], false).stroke({ width: 0.006, color: INK });

    this.dust.forEach((speck, i) => {
      const part = i / DUST;
      const from = this.path(seat.x - way * (0.14 + part * 1.3), flight);
      const drift = Math.sin(i * 12.9) * 0.05 * (0.4 + part);
      speck.position.set(from.x, from.y - 0.04 - 0.1 * part ** 2 + drift);
      speck.alpha = (1 - part) * (0.35 + 0.65 * Math.sin(time * 6 + i * 2.4) ** 2);
      speck.scale.set((0.03 + 0.03 * Math.abs(Math.sin(i * 7.7))) / speck.texture.width);
    });

    const middle = this.path(front - (way * LENGTH) / 2, flight);
    return { x: middle.x, y: middle.y, inside: clamp(Math.min(middle.x - left, right - middle.x) / 0.8) };
  }

  /** The path across the sky, which climbs a little and rises and falls in a long wave. */
  private path(x: number, { way }: Flight): Point & { slope: number } {
    const { past } = this;
    const from = x - past!.x;
    return { x, y: past!.y + way * 0.05 * from + 0.06 * Math.sin(from * 1.5), slope: Math.atan(way * 0.05 + 0.09 * Math.cos(from * 1.5)) };
  }
}

/** Draws something in ink, with moonlight along the top of it. */
function silhouette(pen: Pen, draw: (color: number) => void) {
  pen.save();
  pen.translate(0, 0.005);
  draw(MOONLIGHT);
  pen.restore();
  draw(INK);
}

/** A reindeer at full gallop to the right, around the middle of its body. */
function paintReindeer(sharpness: number): Sprite {
  return paint(around(0.15), sharpness * 1.5, (pen) =>
    silhouette(pen, (color) => {
      for (const leg of ["M.045 -.008 L.074 -.026 L.102 -.02", "M.038 -.012 L.062 -.044 L.088 -.05", "M-.045 -.006 L-.07 -.032 L-.1 -.036", "M-.036 -.012 L-.056 -.046 L-.084 -.062"]) drawLine(pen, leg, color, 0.0095);
      drawOval(pen, color, 0, 0, 0.06, 0.024);
      drawOval(pen, color, 0.036, 0.004, 0.027, 0.025);
      drawLine(pen, "M.044 .008 L.074 .05", color, 0.023);
      drawLine(pen, "M.076 .055 L.104 .05", color, 0.016);
      drawLine(pen, "M.068 .064 L.054 .072", color, 0.008);
      drawLine(pen, "M-.056 .008 L-.072 .02", color, 0.01);
      // Its antlers.
      drawLine(pen, "M.076 .06 C.07 .08 .054 .09 .05 .116 M.064 .082 L.076 .104 M.056 .094 L.038 .1", color, 0.0055);
      drawLine(pen, "M.082 .06 C.086 .082 .08 .098 .088 .116 M.084 .084 L.1 .098", color, 0.0055);
    }),
  );
}

/** Santa in his sleigh, on his way to the right, with his sack behind him. The runners are a little below 0. */
function paintSleigh(sharpness: number): Sprite {
  return paint(around(0.25), sharpness * 1.5, (pen) =>
    silhouette(pen, (color) => {
      const fill = (path: string) => {
        pen.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
        pen.fill(new Path2D(path));
      };
      drawLine(pen, "M-.16 -.045 L.1 -.045 C.16 -.045 .175 -.002 .14 .008", color, 0.01);
      drawLine(pen, "M-.1 0 L-.11 -.045 M.05 0 L.06 -.045", color, 0.009);
      fill("M-.13 -.01 C-.15 .05 -.13 .09 -.165 .125 C-.11 .125 -.08 .08 -.05 .055 C-.01 .04 .04 .04 .07 .065 C.09 .09 .135 .1 .13 .065 C.125 .02 .1 -.01 .05 -.012 Z");
      // The sack, tied at its neck.
      drawOval(pen, color, -0.08, 0.115, 0.055, 0.058);
      fill("M-.1 .16 L-.075 .165 L-.07 .195 L-.115 .192 Z");
      drawOval(pen, color, 0.008, 0.095, 0.037, 0.05);
      drawOval(pen, color, 0.02, 0.155, 0.021, 0.022);
      drawOval(pen, color, 0.034, 0.142, 0.015, 0.018);
      fill("M-.004 .162 L.042 .166 C.03 .195 .01 .205 -.022 .196 C-.004 .19 -.002 .178 -.004 .162 Z");
      drawOval(pen, color, -0.024, 0.194, 0.0085);
      drawLine(pen, "M.018 .118 L.048 .096 L.076 .102", color, 0.017);
    }),
  );
}
