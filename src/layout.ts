/** Sizes in metres, with y pointing up and the floor at 0. */

/** The width on screen, unless the screen is so wide that LEAST_HEIGHT wouldn't fit. */
export const VIEW_WIDTH = 8.4;
export const LEAST_HEIGHT = 5.7;
/** How far the bottom of the screen is below the floor, which isn't drawn. */
export const BELOW_FLOOR = 0.12;

/** The room above the trunk for the star. */
const STAR_ROOM = 0.8;
export const trunkTop = (height: number) => height - STAR_ROOM;

export const CRATE = { width: 2.1, height: 0.8, wall: 0.1, xs: [-3.1, 3.1] };

export interface LimbPlan {
  /** 1 for the right side of the trunk, -1 for the left. */
  dir: 1 | -1;
  /** From 0 for the lowest limbs to 1 for the highest. */
  up: number;
  length: number;
}

const TIERS = 8;
const LOWEST = 1.5;

/** The limbs from the bottom of the tree to the top, a right and a left in turn. */
export const LIMBS: LimbPlan[] = Array.from({ length: TIERS * 2 }, (_, i) => {
  const up = Math.floor(i / 2) / (TIERS - 1);
  return { dir: i % 2 === 0 ? 1 : -1, up, length: 5.1 - 4 * up ** 1.3 };
});

/**
 * Where a limb joins the trunk, and how far its needles hang below it there, for a tree that
 * fills a height. The lowest needles reach the floor.
 */
export function limbShape({ dir, up }: LimbPlan, height: number): { y: number; depth: number } {
  const range = trunkTop(height) - 0.45 - LOWEST;
  const gap = range / (TIERS - 1);
  return { y: LOWEST + up * range + dir * gap * 0.08, depth: Math.max(gap * (1.75 - up * 0.55), up === 0 ? 2.5 : 0.5) };
}

/** The last part of every limb is soft, from this fraction of its length to the tip. */
export const SOFT_FROM = 0.8;

export type Kind = "bauble" | "bell" | "lights" | "star";

export interface PiecePlan {
  kind: Kind;
  mass: number;
  radius: number;
  color: number;
}

const COLORS = [0xc8372d, 0xd9a441, 0x3f6fa8, 0xe9e2d0, 0x2f8f83, 0x8a4f9e];

export const PIECES: PiecePlan[] = [
  ...Array.from({ length: 17 }, (_, i): PiecePlan => {
    const radius = [0.18, 0.22, 0.27][i % 3]!;
    return { kind: "bauble", mass: radius * radius * 4, radius, color: COLORS[i % COLORS.length]! };
  }),
  { kind: "bell", mass: 0.5, radius: 0.27, color: 0xc79a3b },
  { kind: "bell", mass: 0.5, radius: 0.27, color: 0xc79a3b },
  { kind: "lights", mass: 0.4, radius: 0.07, color: 0xffd977 },
  { kind: "lights", mass: 0.4, radius: 0.07, color: 0xffb27a },
  { kind: "star", mass: 0.4, radius: 0.36, color: 0xffcf3f },
];

export const BULBS = 14;
export const BULB_GAP = 0.3;
