/** Sizes in metres, with y pointing up from the floor, and x to the right from the trunk. */

/** The width on screen, unless the screen is so wide that LEAST_HEIGHT wouldn't fit. */
export const VIEW_WIDTH = 8.4;
export const LEAST_HEIGHT = 5.7;
/** How far the bottom of the screen is below the front of the floor. */
export const BELOW_FLOOR = 0.12;

/** How much of the width is to the left of the trunk. The tree has the right two thirds. */
export const TRUNK_ACROSS = 2 / 3;

/** Where the wall meets the floor, up the screen. */
export const FLOOR_BACK = 1.2;

export const HEARTH = { x: -4.25, width: 2.6, top: 1.55 };
/** The opening of the fireplace. */
export const FIRE = { x: HEARTH.x, bottom: HEARTH.top, width: 1.5, height: 1.2 };
/** The top of the shelf over the fire. */
export const MANTEL = { y: 3.42, width: 2.72, lip: 0.05 };
/** Hooks under the shelf: how high, and where along it. */
export const RACK = { y: 3.2, xs: [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1].map((x) => HEARTH.x + x) };

export const CRATE = { x: -4.3, width: 2.45, height: 0.8, wall: 0.1 };
/** Where the garlands start: draped over a corner of the crate, and over the end of the mantel. */
export const CORNERS = [
  { x: CRATE.x + CRATE.width / 2, y: CRATE.height + 0.04 },
  { x: HEARTH.x + MANTEL.width / 2 + 0.1, y: MANTEL.y + 0.05 },
];

/** The light switch, on the wall between the fireplace and the window. */
export const SWITCH = { x: -2.8, y: 4.15 };

/** The clock over the mantel, for a room of a height: its middle, the size of its face, and of the wreath around it. */
export function clockPlace(height: number): { x: number; y: number; face: number; wreath: number } {
  const wreath = isTall(height) ? 0.8 : 0.52;
  return { x: HEARTH.x, y: isTall(height) ? 5.7 : (MANTEL.y + 0.62 + height - 0.24) / 2, face: wreath * 0.8, wreath };
}

/** A room this high has a taller window, a bigger clock, and more boughs on the tree. */
export const isTall = (height: number) => height > 8;

const FRAME = 0.2;

/** The window, for a room of a height: the outside of its frame, and the bar between its small panes and its wide ones. */
export function windowPlace(height: number) {
  const top = height - 0.55;
  return { left: -2.65, right: 2.65, bottom: 1.85, top, frame: FRAME, bar: top - FRAME - (isTall(height) ? 1.2 : 0.5) - 0.15 };
}

/** The middle of the lantern, which hangs from the beam. */
export const lanternPlace = (height: number) => ({ x: -2.1, y: height - (isTall(height) ? 2.1 : 0.78) });

// The tree

/** The room above the trunk for the star. */
const STAR_ROOM = 0.8;
export const trunkTop = (height: number) => height - STAR_ROOM;

/** The trunk's wander from side to side, from the floor to its top. */
const WANDER = [0, 0.01, -0.06, -0.12, -0.08, 0, 0.18];

/** Where the trunk is, at a fraction of its height. */
export function trunkX(fraction: number): number {
  const at = Math.min(Math.max(fraction, 0), 1) * (WANDER.length - 1);
  const i = Math.min(Math.floor(at), WANDER.length - 2);
  return WANDER[i]! + (WANDER[i + 1]! - WANDER[i]!) * (at - i);
}

export interface LimbPlan {
  /** 1 for the right side of the trunk, -1 for the left. */
  dir: 1 | -1;
  /** From 0 for the lowest limbs to 1 for the highest. */
  up: number;
  length: number;
  /** How far the tip points up from level, in radians. */
  tilt: number;
  /** How hard it is to bend. */
  stiffness: number;
  /** It often throws off what's hung on it. */
  grumpy: boolean;
}

const limb = (
  dir: 1 | -1,
  up: number,
  length: number,
  degrees: number,
  stiffness = 1,
  grumpy = false,
): LimbPlan => ({ dir, up, length, tilt: (degrees * Math.PI) / 180, stiffness, grumpy });

/** The limbs, from the bottom of the tree to the top. No two are alike. */
export const LIMBS: LimbPlan[] = [
  limb(1, 0, 3.1, -5),
  limb(-1, 0.01, 2.5, -8, 1.2),
  limb(-1, 0.13, 2.95, -3, 0.8),
  limb(1, 0.18, 2.9, -4),
  limb(1, 0.29, 1.7, -3, 1.6),
  limb(-1, 0.31, 2.2, 0),
  limb(1, 0.44, 2.35, 1, 0.7),
  limb(-1, 0.49, 2, 2),
  limb(1, 0.56, 1.15, 4, 1, true),
  limb(-1, 0.61, 1.1, 9, 1.5),
  limb(1, 0.69, 1.65, 10, 0.8),
  limb(-1, 0.73, 1.35, 13),
  limb(1, 0.8, 0.95, 20),
  limb(-1, 0.84, 0.75, 26),
  limb(1, 0.9, 0.7, 35),
  limb(-1, 0.95, 0.6, 46),
  limb(1, 1, 0.45, 55),
];

const LOWEST = 1.95;
/** How far the tree's limbs are spread, from the lowest to the highest. */
export const limbRange = (height: number) => trunkTop(height) - 0.45 - LOWEST;

/** Where a limb joins the trunk, and how far below it things can be hung there, for a tree that fills a height. */
export function limbShape(plan: LimbPlan, height: number): { x: number; y: number; depth: number } {
  const range = limbRange(height);
  const y = LOWEST + plan.up * range;
  const below = LIMBS.filter(({ dir, up }) => dir === plan.dir && up < plan.up).at(-1);
  const depth = below ? Math.min(Math.max((plan.up - below.up) * range * 1.25 + 0.2, 0.5), 1.8) : 1;
  return { x: trunkX(y / trunkTop(height)), y, depth };
}

/** The last part of every limb is soft, from this fraction of its length to the tip. */
export const SOFT_FROM = 0.8;

// The ornaments

export type Kind =
  | "bauble"
  | "reflector"
  | "drop"
  | "spinner"
  | "cone"
  | "grapes"
  | "lantern"
  | "bird"
  | "santa"
  | "icicle"
  | "cane"
  | "pickle"
  | "bell"
  | "garland"
  | "star";

export interface PiecePlan {
  kind: Kind;
  mass: number;
  /** Half its height. */
  radius: number;
  color: number;
  /** Where it waits to be hung. */
  home: "crate" | "corner" | "rack" | "mantel";
}

const RED = 0xa32d2d;
const BLUE = 0x185fa5;
const GOLD = 0xd9a520;
const CREAM = 0xeadfc6;
const TEAL = 0x0f6e56;
const PINK = 0xd4537e;
const PURPLE = 0x6a4fa0;

const piece = (kind: Kind, radius: number, color: number, home: PiecePlan["home"] = "crate"): PiecePlan => ({
  kind,
  radius,
  color,
  home,
  mass: { bell: 0.5, star: 0.4, garland: 0.4, icicle: 0.03 }[kind as string] ?? radius * radius * 4,
});

export const PIECES: PiecePlan[] = [
  piece("bauble", 0.2, RED),
  piece("bauble", 0.17, BLUE),
  piece("reflector", 0.2, TEAL),
  piece("drop", 0.21, GOLD),
  piece("bauble", 0.23, GOLD),
  piece("cone", 0.2, 0xba7517),
  piece("spinner", 0.2, RED),
  piece("santa", 0.21, RED),
  piece("lantern", 0.19, TEAL),
  piece("bauble", 0.17, PINK),
  piece("grapes", 0.2, BLUE),
  piece("reflector", 0.18, PURPLE),
  piece("pickle", 0.21, 0x639922),
  piece("bird", 0.16, PINK),
  piece("bauble", 0.2, TEAL),
  piece("cane", 0.2, RED),
  piece("drop", 0.21, PURPLE),
  piece("cone", 0.18, 0xba7517),
  piece("icicle", 0.22, 0x9aa3ad),
  piece("bauble", 0.18, CREAM),
  piece("drop", 0.21, TEAL, "rack"),
  piece("lantern", 0.19, GOLD, "rack"),
  piece("icicle", 0.22, 0x9aa3ad, "rack"),
  piece("grapes", 0.2, PURPLE, "rack"),
  piece("spinner", 0.2, PINK, "rack"),
  piece("cane", 0.2, RED, "rack"),
  piece("reflector", 0.2, BLUE, "mantel"),
  piece("bird", 0.16, BLUE, "mantel"),
  piece("bell", 0.24, GOLD, "mantel"),
  piece("bell", 0.24, GOLD, "mantel"),
  piece("garland", 0.07, RED, "corner"),
  piece("garland", 0.07, GOLD, "corner"),
  piece("star", 0.32, 0xffcf3f, "mantel"),
];

/** The beads of a garland. */
export const BEADS = 16;
export const BEAD_GAP = 0.26;

// The presents

/** What a present sounds like when it's shaken. */
export type Inside =
  | "rattle"
  | "jingle"
  | "thunk"
  | "squeak"
  | "slosh"
  | "moo"
  | "marbles"
  | "boing"
  | "quack"
  | "socks"
  | "tick"
  | "clack";

export interface PresentPlan {
  shape: "box" | "hatbox" | "stick";
  /** Its middle. */
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  color: number;
  ribbon: number;
  inside: Inside;
}

const box = (
  left: number,
  bottom: number,
  width: number,
  height: number,
  color: number,
  ribbon: number,
  inside: Inside,
  shape: PresentPlan["shape"] = "box",
): PresentPlan => ({ shape, x: left + width / 2, y: bottom + height / 2, width, height, angle: 0, color, ribbon, inside });

export const PRESENTS: PresentPlan[] = [
  box(-2.95, 0, 0.95, 0.7, BLUE, 0xfac775, "thunk"),
  box(-2.85, 0.7, 0.6, 0.42, CREAM, RED, "rattle"),
  box(-1.95, 0, 0.58, 0.95, TEAL, CREAM, "slosh"),
  box(-1.88, 0.95, 0.42, 0.34, 0xfac775, BLUE, "jingle"),
  box(-1.32, 0, 0.7, 0.42, PINK, CREAM, "squeak"),
  box(-1.22, 0.42, 0.45, 0.34, CREAM, TEAL, "tick"),
  box(0.72, 0, 1, 0.36, 0xfac775, RED, "marbles"),
  box(0.88, 0.36, 0.66, 0.46, 0x72243e, 0xf4c0d1, "quack", "hatbox"),
  box(1.77, 0, 0.5, 1.05, TEAL, 0xfac775, "moo"),
  box(2.3, 0, 0.48, 0.6, BLUE, CREAM, "boing"),
  box(2.33, 0.6, 0.4, 0.36, CREAM, RED, "socks"),
  { shape: "stick", x: -0.17, y: 0.54, width: 1.5, height: 0.09, angle: -0.5, color: 0xc9a67a, ribbon: RED, inside: "clack" },
];
