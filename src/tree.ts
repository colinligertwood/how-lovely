import type { Sprite } from "pixi.js";
import { SOFT_FROM, isTall, trunkX } from "./layout";
import { clamp, css, mix, paint, type Pen } from "./paint";
import { between, seeded } from "./random";
import type { Limb } from "./sim";

const DEEP = 0x11261d;
const SHADE = 0x1f4531;
const GREEN = 0x3d7449;
const BRIGHT = 0x82aa5a;
/** The ends of the limbs nearest the fire, and nearest the window's light. */
const WARM = 0xbdb45c;
const COOL = 0x86b69c;
const NEW_GROWTH = 0x86b45f;
const NEW_GROWTH_LIT = 0xcfe394;
const BARK = 0x6b4a33;

interface Point {
  x: number;
  y: number;
}

interface Spray {
  from: Point;
  to: Point;
  /** From 0 in the dark to 1 in full light. */
  light: number;
  /** From 0 for old wood to 1 for the soft end of a limb. */
  fresh: number;
  /** The length of its needles. */
  needle?: number;
}

/** The colour of needles in some light, through four shades from dark to bright. */
function ramp(light: number, ...[dark, dim, clear, bright]: [number, number, number, number]): number {
  if (light < 0.35) return mix(dark, dim, light / 0.35);
  if (light < 0.65) return mix(dim, clear, (light - 0.35) / 0.3);
  return mix(clear, bright, (light - 0.65) / 0.35);
}

/** The soft end of a limb is this year's growth, a brighter green. */
const freshness = (along: number) => clamp((along - SOFT_FROM + 0.09) / 0.14);

/** A small branch with needles on both sides, dark where it starts and lit at its tip. */
export function drawSpray(pen: Pen, { from, to, light, fresh, needle = 0.11 }: Spray, random: () => number, lit = BRIGHT) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const bend = { x: from.x + dx * 0.62, y: from.y + dy * 0.22 };
  const steps = Math.max(7, Math.round(Math.hypot(dx, dy) / (needle * 0.15)));
  const parts = 6;
  for (let part = 0; part < parts; part++) {
    const bright = clamp(light * (0.4 + (0.75 * (part + 1)) / parts) + between(random, -0.07, 0.07));
    const old = ramp(bright, DEEP, SHADE, GREEN, lit);
    const young = ramp(bright, SHADE, GREEN, NEW_GROWTH, NEW_GROWTH_LIT);
    pen.strokeStyle = css(mix(old, young, fresh * 0.85));
    pen.lineWidth = needle * between(random, 0.075, 0.12);
    pen.beginPath();
    for (let i = Math.floor((part * steps) / parts); i < ((part + 1) * steps) / parts; i++) {
      const t = i / steps;
      const x = (1 - t) ** 2 * from.x + 2 * t * (1 - t) * bend.x + t * t * to.x;
      const y = (1 - t) ** 2 * from.y + 2 * t * (1 - t) * bend.y + t * t * to.y;
      const angle = Math.atan2(
        2 * (1 - t) * (bend.y - from.y) + 2 * t * (to.y - bend.y),
        2 * (1 - t) * (bend.x - from.x) + 2 * t * (to.x - bend.x),
      );
      for (const side of [-1, 1]) {
        const lean = angle + side * between(random, 0.4, 0.95) * (1 - t * 0.45);
        const long = needle * between(random, 0.7, 1.15) * (1 - t * 0.3);
        pen.moveTo(x, y);
        pen.lineTo(x + Math.cos(lean) * long, y + Math.sin(lean) * long);
      }
    }
    pen.stroke();
  }
}

/** How far a limb's longest twigs hang, for a tree with more or less space between its limbs. */
export const hang = ({ depth, plan }: Limb) =>
  Math.min(0.14 + depth * 0.5, 0.95) * (0.55 + 0.45 * Math.min(plan.length / 2, 1));

interface Bough {
  dir: 1 | -1;
  length: number;
  /** How far its longest twigs hang. */
  drop: number;
  /** How much light it gets, from 0 to 1. */
  light: number;
}

/**
 * A bough: a bare branch with tufts along its top and twigs that hang from it, uneven and with
 * gaps, so that what's behind shows through.
 */
export function paintBough({ dir, length, drop, light }: Bough, sharpness: number, seed: number): Sprite {
  const random = seeded(seed);
  const inner = { left: -0.2, right: length + 0.28 };
  const area = {
    left: dir > 0 ? inner.left : -inner.right,
    right: dir > 0 ? inner.right : -inner.left,
    bottom: -drop - 0.25,
    top: 0.32,
  };
  // Places along it where the twigs have broken off.
  const gaps = Array.from({ length: Math.round(length * 1.3) }, () => ({ at: between(random, 0.1, 0.85), wide: between(random, 0.04, 0.13) / length }));
  const bare = (along: number) => gaps.some(({ at, wide }) => Math.abs(at - along) < wide);
  const lit = (along: number) => mix(BRIGHT, dir < 0 ? WARM : COOL, clamp(along * 1.1 - 0.1));

  return paint(area, sharpness, (pen) => {
    const twigs = (count: number, reach: number, shade: number) => {
      const sprays: (Spray & { along: number })[] = [];
      for (let i = 0; i < count; i++) {
        const along = clamp((i + between(random, 0, 1)) / count);
        if (bare(along)) continue;
        const down = drop * reach * between(random, 0.16, 1.05) * (1.05 - 0.72 * along ** 1.5);
        const x = length * along;
        const to = { x: dir * (x + between(random, 0, 0.12)), y: -down };
        const from = { x: dir * Math.max(x - between(random, 0.12, 0.3), -0.05), y: between(random, -0.03, 0.03) };
        const bright = clamp(shade + light * 0.25 + along * 0.3 + between(random, -0.16, 0.16));
        sprays.push({ from, to, light: bright, fresh: freshness(along), along });
      }
      // The lower ones first, so that each hangs over the one below it.
      sprays.sort((a, b) => a.to.y - b.to.y);
      for (const spray of sprays) drawSpray(pen, spray, random, lit(spray.along));
    };
    twigs(Math.round(3 + length * 8), 0.85, 0.05);

    pen.strokeStyle = css(mix(BARK, 0x1c120e, 0.35));
    pen.beginPath();
    pen.lineWidth = 0.05;
    pen.moveTo(-dir * 0.12, 0);
    pen.lineTo(dir * length * 0.5, 0.005);
    pen.stroke();
    pen.lineWidth = 0.026;
    pen.beginPath();
    pen.moveTo(dir * length * 0.45, 0.005);
    pen.lineTo(dir * length * 0.97, 0);
    pen.stroke();
    pen.strokeStyle = css(0xa57c56, 0.7);
    pen.lineWidth = 0.012;
    pen.beginPath();
    pen.moveTo(0, 0.014);
    pen.lineTo(dir * length * 0.8, 0.01);
    pen.stroke();

    twigs(Math.round(4 + length * 9.5), 1, 0.32);
    const tufts = Math.round(3 + length * 7);
    for (let i = 0; i < tufts; i++) {
      const along = clamp((i + random()) / tufts);
      if (bare(along)) continue;
      const x = length * along;
      drawSpray(
        pen,
        {
          from: { x: dir * Math.max(x - 0.16, 0), y: 0.01 },
          to: { x: dir * (x + 0.1), y: between(random, 0.02, 0.17) * (1.1 - along * 0.6) },
          light: clamp(0.5 + light * 0.25 + along * 0.25 + between(random, -0.12, 0.12)),
          fresh: freshness(along),
        },
        random,
        lit(along),
      );
    }
    // The tip.
    drawSpray(pen, { from: { x: dir * (length - 0.3), y: 0 }, to: { x: dir * (length + 0.12), y: 0.01 }, light: 0.85, fresh: 1 }, random, lit(1));
  });
}

/** Boughs that point out of the picture, down the front of the trunk. */
export function paintFront(top: number, sharpness: number): Sprite {
  const random = seeded(71);
  return paint({ left: -1.1, right: 1.1, bottom: 0.9, top: top + 0.35 }, sharpness, (pen) => {
    const count = Math.round(top / 0.62);
    for (let i = count - 1; i > 0; i--) {
      const at = 0.27 + (i / count) * 0.7;
      // Places where the trunk shows.
      if (i % 4 === 2) continue;
      const [x, y] = [trunkX(at) + between(random, -0.14, 0.14), at * top];
      const size = 0.72 - at * 0.38;
      const lean = between(random, -0.35, 0.35);
      for (let j = 0; j < 9; j++) {
        const spread = lean + ((j * 5) % 9) / 9 - 0.44;
        const long = size * between(random, 0.6, 1);
        const to = { x: x + Math.sin(spread) * long, y: y - Math.cos(spread) * long };
        drawSpray(pen, { from: { x, y }, to, light: clamp(0.34 + at * 0.2 + between(random, -0.14, 0.16)), fresh: 0 }, random);
      }
    }
    // The shoot at the top, which holds the star.
    for (let i = 0; i < 12; i++) {
      const y = top - 0.55 + i * 0.045;
      const side = i % 2 ? 1 : -1;
      const x = trunkX(y / top);
      const to = { x: x + side * (0.3 - i * 0.02) * between(random, 0.6, 1), y: y + between(random, 0.06, 0.2) };
      drawSpray(pen, { from: { x, y }, to, light: clamp(0.6 + between(random, -0.1, 0.15)), fresh: 0, needle: 0.09 }, random);
    }
  });
}

/** The trunk, which wanders on its way up. */
export function paintTrunk(top: number, sharpness: number): Sprite {
  const random = seeded(7);
  const base = 0.82;
  const middle = (at: number) => ({ x: trunkX(at), y: base + at * (top + 0.06 - base) });
  const wide = (at: number) => 0.15 - at * 0.12;
  return paint({ left: -0.5, right: 0.5, bottom: base, top: top + 0.1 }, sharpness, (pen) => {
    const steps = Array.from({ length: 25 }, (_, i) => i / 24);
    const edge = (side: number) => (at: number) => ({ x: middle(at).x + side * wide(at), y: middle(at).y });
    const outline = [...steps.map(edge(-1)), ...[...steps].reverse().map(edge(1))];
    pen.beginPath();
    for (const { x, y } of outline) pen.lineTo(x, y);
    pen.closePath();
    const bark = pen.createLinearGradient(-0.2, 0, 0.2, 0);
    bark.addColorStop(0, "#9a7350");
    bark.addColorStop(0.45, "#6b4a33");
    bark.addColorStop(1, "#3a271f");
    pen.fillStyle = bark;
    pen.fill();
    pen.clip();
    for (let i = 0; i < top * 70; i++) {
      const at = random();
      const { x, y } = middle(at);
      const off = between(random, -1, 1) * wide(at);
      pen.strokeStyle = css(random() < 0.6 ? 0x2c1c16 : 0xb48c64, between(random, 0.2, 0.55));
      pen.lineWidth = between(random, 0.006, 0.016);
      pen.beginPath();
      pen.moveTo(x + off, y);
      pen.quadraticCurveTo(x + off + between(random, -0.02, 0.02), y + 0.05, x + off * 0.95, y + between(random, 0.06, 0.16));
      pen.stroke();
    }
  });
}

/** Boughs that nothing hangs on, behind the limbs: where each joins the trunk, and its slope. */
export function backBoughs(limbs: Limb[], height: number): (Bough & Point & { slope: number })[] {
  const behind = isTall(height) ? limbs.map((_, i) => i) : [0, 2, 4, 5, 10, 13];
  return behind.map((i) => {
    const limb = limbs[i]!;
    const { x, y } = limb.body.getPosition();
    const { dir, length, tilt } = limb.plan;
    return {
      x,
      y: y - limb.depth * (isTall(height) ? 0.42 : 0.24),
      dir,
      length: length * (0.58 + ((i * 5) % 7) * 0.05),
      drop: hang(limb) * 0.85,
      light: 0,
      slope: (tilt - 0.12) * dir,
    };
  });
}
