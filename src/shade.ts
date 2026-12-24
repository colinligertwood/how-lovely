import { Container, Sprite, Texture } from "pixi.js";
import type { Hearth } from "./hearth";
import type { Screen } from "./interior";
import { ARMCHAIR, BASKET, BEAM, FIRE, FLOOR_BACK, FLOOR_LAMP, FOOTSTOOL, HEARTH, KNITTING, SLIPPERS } from "./layout";
import { clamp, css, paint, softCircle, type Pen } from "./paint";
import type { Present } from "./presents";

const DARK = 0x120810;

/** Something that throws a shadow on the floor: the middle of its foot, half its width, and its height. */
interface Caster {
  x: number;
  y: number;
  half: number;
  high: number;
}

/** A light that throws shadows: the place on the floor under it, and how high above that it is. */
interface Source {
  x: number;
  y: number;
  up: number;
  /** The longest shadow it throws, in metres. */
  most: number;
}

const FURNITURE: Caster[] = [
  { x: ARMCHAIR.x, y: ARMCHAIR.y + 0.12, half: 0.74, high: 1.9 },
  { x: FOOTSTOOL.x, y: FOOTSTOOL.y + 0.06, half: FOOTSTOOL.width / 2, high: 0.45 },
  { x: KNITTING.x, y: KNITTING.y + 0.05, half: 0.24, high: 0.5 },
  { x: SLIPPERS.x, y: SLIPPERS.y + 0.04, half: 0.2, high: 0.12 },
  { x: BASKET.x, y: BASKET.y + 0.03, half: BASKET.half, high: 0.5 },
  // The tree, with its lowest limbs.
  { x: 0.1, y: 0.5, half: 1.5, high: 3 },
];
const FIRELIGHT: Source = { x: FIRE.x, y: FIRE.bottom, up: 1, most: 2.6 };
const LAMPLIGHT: Source = { x: FLOOR_LAMP.x, y: 0.95, up: 3.1, most: 1.4 };
/** How dark each kind of shadow is at its darkest, from 0 to 1. */
const FIRE_SHADOW = 0.62;
const LAMP_SHADOW = 0.4;
const CONTACT = 0.7;

/** The shadow of one thing: thrown by the fire, thrown by the lamp, and close around its foot. */
interface Shadow {
  fire: Sprite;
  lamp: Sprite;
  foot: Sprite;
}

/** What makes the room look deep: its far walls fall into the dark, and what stands on the floor throws shadows across it. */
export class Shade {
  /** Goes over the walls. */
  readonly walls = new Container();
  /** Goes over the floor and the rug, under the furniture. */
  readonly floor = new Container();
  /** Goes over the cloth around the tree, under the presents. */
  readonly underPresents = new Container();
  private readonly streak = streakTexture();
  private readonly spot = softCircle(48, DARK).texture;
  private readonly furniture: Shadow[];
  private readonly presents: Shadow[];

  /** `interior` is the painted room, with holes for the window's glass. */
  constructor(screen: Screen, interior: Sprite, presents: number, sharpness: number) {
    this.walls.addChild(paintDusk(screen, interior, sharpness));
    this.furniture = FURNITURE.map(() => this.shadow(this.floor));
    this.presents = Array.from({ length: presents }, () => this.shadow(this.underPresents));
  }

  /** `dark` is how dark it is outside, and `lamp` how bright the floor lamp is, both from 0 to 1. */
  draw(hearth: Hearth, presents: { present: Present; isHeld: boolean }[], dark: number, lamp: number) {
    const { time, burning, heat, flare, duck } = hearth;
    this.walls.alpha = (0.35 + 0.65 * dark) * (1 - 0.3 * lamp);
    // The shadows sway as the flames do.
    const fire = {
      ...FIRELIGHT,
      x: FIRELIGHT.x + 0.1 * Math.sin(time * 2.7) + 0.06 * Math.sin(time * 6.1 + 1),
      up: FIRELIGHT.up + 0.14 * (burning - 0.5) + 0.25 * heat,
    };
    const byFire = FIRE_SHADOW * (0.2 + 0.8 * dark) * clamp(0.62 + 0.3 * burning + 0.2 * heat + 0.2 * flare) * (1 - 0.6 * duck);
    const byLamp = LAMP_SHADOW * lamp * (0.3 + 0.7 * dark);
    const cast = ({ fire: streak, lamp: short, foot }: Shadow, caster: Caster, faint: number) => {
      throwShadow(streak, caster, fire, byFire * faint);
      throwShadow(short, caster, LAMPLIGHT, byLamp * faint);
      foot.position.set(caster.x, caster.y - 0.03);
      foot.setSize(caster.half * 3, caster.half * 0.75);
      foot.alpha = CONTACT * faint;
    };
    this.furniture.forEach((shadow, i) => cast(shadow, FURNITURE[i]!, 1));
    this.presents.forEach((shadow, i) => {
      const { present, isHeld } = presents[i]!;
      const { width, height } = present.plan;
      const { x, y } = present.body.getPosition();
      const angle = present.body.getAngle();
      const [across, up] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
      const [half, tall] = [(width * across + height * up) / 2, (height * across + width * up) / 2];
      // It's fainter the further the present is from the floor.
      const lifted = Math.max(y - tall, 0);
      cast(shadow, { x, y: 0.05, half, high: y + tall }, clamp(1 - lifted / 0.7) * (isHeld ? 0.7 : 1));
    });
  }

  private shadow(layer: Container): Shadow {
    const add = (texture: Texture, anchor: number) => {
      const sprite = layer.addChild(new Sprite(texture));
      sprite.anchor.set(anchor, 0.5);
      return sprite;
    };
    return { foot: add(this.spot, 0.5), lamp: add(this.streak, 0), fire: add(this.streak, 0) };
  }
}

/** Lays a shadow on the floor, from the foot of what throws it away from a light. */
function throwShadow(sprite: Sprite, { x, y, half, high }: Caster, light: Source, dark: number) {
  const [dx, dy] = [x - light.x, y - light.y];
  const away = Math.max(Math.hypot(dx, dy), 0.01);
  const reach = high < light.up * 0.9 ? (away * high) / (light.up - high) : Infinity;
  // What's wide across the light throws a wide shadow. The floor is seen from low down, so its depth is a quarter of its width.
  const wide = 2 * half * (Math.abs(dy) / away + (0.35 * Math.abs(dx)) / away);
  sprite.position.set(x, y);
  sprite.rotation = Math.atan2(dy, dx);
  // The texture has room at its sides for its soft edges.
  sprite.setSize((half * Math.abs(dx)) / away + Math.min(reach, light.most), wide * 2);
  sprite.alpha = dark;
}

/** A shadow that starts at its left edge, and spreads, softens, and fades towards its right. */
function streakTexture(): Texture {
  const [width, height] = [160, 96];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d")!;
  const image = pen.createImageData(width, height);
  for (let i = 0; i < width; i++) {
    const along = i / (width - 1);
    const [half, soft] = [0.46 + 0.14 * along, 0.06 + 0.34 * along];
    for (let j = 0; j < height; j++) {
      const out = Math.abs((j / (height - 1)) * 2 - 1);
      const edge = clamp((half + soft - out) / (2 * soft));
      const alpha = edge * edge * (3 - 2 * edge) * (1 - along) ** 1.1;
      image.data.set([DARK >> 16, (DARK >> 8) & 255, DARK & 255, Math.round(alpha * 255)], (j * width + i) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  return Texture.from(canvas);
}

/** The dark that gathers on the walls: under the ceiling, at both sides of the room, along the floor, and beside the chimney. */
function paintDusk({ left, right, top, below }: Screen, interior: Sprite, sharpness: number): Sprite {
  return paint({ left, right, bottom: -below, top }, sharpness, (pen) => {
    const ceiling = top - BEAM;
    fade(pen, [0, ceiling, 0, ceiling - 2.8], [left, ceiling - 2.8, right - left, 2.8], 0.62);
    for (const [side, into] of [[left, 1], [right, -1]] as const) {
      fade(pen, [side, 0, side + into * 2.4, 0], [Math.min(side, side + into * 2.4), FLOOR_BACK, 2.4, ceiling - FLOOR_BACK], 0.6);
    }
    // Where the wall meets the floor.
    fade(pen, [0, FLOOR_BACK, 0, FLOOR_BACK + 1], [left, FLOOR_BACK, right - left, 1], 0.42);
    fade(pen, [0, FLOOR_BACK, 0, FLOOR_BACK - 0.45], [left, FLOOR_BACK - 0.45, right - left, 0.45], 0.5);
    // The chimney stands out from the wall.
    for (const [side, into] of [[HEARTH.x - HEARTH.width / 2, -1], [HEARTH.x + HEARTH.width / 2, 1]] as const) {
      fade(pen, [side, 0, side + into * 0.55, 0], [Math.min(side, side + into * 0.55), FLOOR_BACK, 0.55, ceiling - FLOOR_BACK], 0.55);
    }
    // What's outside the window isn't in the room.
    pen.globalCompositeOperation = "destination-in";
    pen.scale(1, -1);
    pen.drawImage(interior.texture.source.resource as HTMLCanvasElement, left, -top, right - left, top + below);
  });
}

/** Darkens a box, from one line to another where the dark has faded to nothing. */
function fade(pen: Pen, line: [number, number, number, number], [x, y, width, height]: [number, number, number, number], alpha: number) {
  const shade = pen.createLinearGradient(...line);
  for (let i = 0; i <= 8; i++) shade.addColorStop(i / 8, css(DARK, alpha * (1 - i / 8) ** 2));
  pen.fillStyle = shade;
  pen.fillRect(x, y, width, height);
}
