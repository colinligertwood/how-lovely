/** Sizes in metres, with y pointing up from the floor, and x to the right from the trunk. */

/** The sides of the smallest room, which has the floor lamp at its left and the tree at its right. */
export const ROOM = { left: -6.55, right: 2.8 };
/** The lowest and the highest that the room's ceiling is, on all but the narrowest screens. */
export const LEAST_HEIGHT = 6.6;
const MOST_HEIGHT = 7.9;
/** The least of the floor that shows in front of what stands on it. */
export const BELOW_FLOOR = 0.12;

/** How thick the beam under the ceiling is. */
export const BEAM = 0.26;

/** The narrowest part of the room that's shown at once, which is most of the tree. */
const TREE_WIDTH = 4;
/** The fewest pixels to a metre that leave the ornaments large enough to touch. */
const LEAST_SCALE = 93;
/** How the room fits a screen. Whatever isn't in view is reached by sliding the picture. */
export interface Frame {
  /** Pixels to a metre. */
  scale: number;
  /** The sides of the room, and its ceiling. */
  left: number;
  right: number;
  top: number;
  /** How much of the floor shows in front of what stands on it. */
  below: number;
  /** How much of the room is in view, across and up. */
  across: number;
  up: number;
}

/**
 * Fits the room to a screen, in pixels. `edge` is how much of the bottom of the screen the system
 * keeps for its own gestures. The floor is painted there, and nothing stands on it.
 */
export function fitRoom(width: number, height: number, edge = 0): Frame {
  const clear = height - edge;
  const whole = Math.min(width / (ROOM.right - ROOM.left), clear / (LEAST_HEIGHT + BELOW_FLOOR));
  const narrow = Math.min(width / TREE_WIDTH, clear / (MOST_HEIGHT + BELOW_FLOOR));
  const small = Math.min(width / (width < height ? TREE_WIDTH : ROOM.right - ROOM.left), LEAST_SCALE);
  const scale = Math.max(whole, narrow, small);
  const [across, up] = [width / scale, height / scale];
  const below = BELOW_FLOOR + edge / scale;
  // A wider room has as much more wall on one side as on the other.
  const spare = Math.max(across - (ROOM.right - ROOM.left), 0);
  const right = Math.min(across / 2, ROOM.right + spare / 2);
  return {
    scale,
    left: Math.min(ROOM.left, right - across),
    right,
    top: Math.max(LEAST_HEIGHT, up - below),
    below,
    across,
    up,
  };
}

/** Where the wall meets the floor, up the screen. */
export const FLOOR_BACK = 1.2;

export const HEARTH = { x: -4.25, width: 2.6, top: 1.55 };
/** The opening of the fireplace. */
export const FIRE = { x: HEARTH.x, bottom: HEARTH.top, width: 1.5, height: 1.2 };
/** The top of the shelf over the fire. */
export const MANTEL = { y: 3.42, width: 2.72, lip: 0.05 };
/** The hooks under the middle of the shelf, for ornaments: how high, and where along it. */
export const RACK = { y: 3.2, xs: [-0.42, 0, 0.42].map((x) => HEARTH.x + x) };
/** The stockings, at both sides of the fire with their toes towards it: where each hangs, and its size. The small one is the cat's. */
export const STOCKINGS = [
  { x: HEARTH.x - 1.17, toe: 1, size: 0.62 },
  { x: HEARTH.x - 0.83, toe: 1, size: 1 },
  { x: HEARTH.x + 0.83, toe: -1, size: 1 },
  { x: HEARTH.x + 1.17, toe: -1, size: 0.92 },
];

/** The floor lamp's dimmer, on the wall beside it. */
export const DIMMER = { x: -5.8, y: 3.2 };

/** The strings of Christmas cards beside the chimney: the right end of the first, how long each is, and how high. */
export const CARD_STRING = { right: HEARTH.x - HEARTH.width / 2 - 0.08, span: 0.98, y: 5.5, sag: 0.26 };
const CARDS_ON_A_STRING = 3;
/** Half a card's width, and its height. */
export const CARD = { half: 0.142, high: 0.36 };

/** What's on each card, from the right. The smallest room has space for the first three. */
export type Card = "santa" | "cat" | "tree" | "snowman" | "candles" | "bell";
const PICTURES: Card[] = ["santa", "cat", "tree", "snowman", "candles", "bell"];

/** The cards, and where each is pegged. */
export const CARDS = PICTURES.map((card, i) => {
  const { right, span, y, sag } = CARD_STRING;
  const along = ((i % CARDS_ON_A_STRING) + 0.5) / CARDS_ON_A_STRING;
  return { card, x: right - span * (Math.floor(i / CARDS_ON_A_STRING) + along), y: y - 2 * sag * along * (1 - along) };
});

/** The card at a point, or null. */
export function cardAt(point: { x: number; y: number }): Card | null {
  const isAt = ({ x, y }: { x: number; y: number }) => Math.abs(point.x - x) < CARD.half + 0.02 && point.y < y + 0.08 && point.y > y - CARD.high - 0.08;
  return CARDS.find(isAt)?.card ?? null;
}

/** The clock over the mantel, for a room of a height: its middle, the size of its face, and of the wreath around it. */
export function clockPlace(height: number): { x: number; y: number; face: number; wreath: number } {
  const wreath = 0.62;
  return { x: HEARTH.x, y: Math.min((MANTEL.y + 0.62 + height - 0.24) / 2, 5.4), face: wreath * 0.8, wreath };
}

/** The radio, at the left end of the mantel: its middle and its size. */
export const RADIO = { x: -5.05, y: MANTEL.y + 0.3, width: 0.62, height: 0.6 };

/** The candles at the right end of the mantel: where each one's flame starts. */
export const CANDLES = [
  { x: HEARTH.x + 0.86, y: MANTEL.y + 0.5 },
  { x: HEARTH.x + 1.14, y: MANTEL.y + 0.4 },
];

/** The bookcase at the left of a wide room: its lower left corner and its size, without its top. */
export const BOOKCASE = { x: -7.98, y: 1.02, width: 1.08, height: 1.5, top: 0.07 };
/** Whether a screen shows the bookcase. */
export const hasBookcase = ({ left }: { left: number }) => left < BOOKCASE.x + BOOKCASE.width;
/** The snow globe on it: the middle of its glass. */
export const GLOBE = { x: BOOKCASE.x + 0.8, y: BOOKCASE.y + BOOKCASE.height + BOOKCASE.top + 0.2, radius: 0.125 };

/** The floor lamp, behind the armchair: its pole, and the middle of its shade. */
export const FLOOR_LAMP = { x: -6.2, y: 3.95 };
/** The armchair, beside the fire and turned towards it: the middle of its foot, and how much larger it is than it's drawn. */
export const ARMCHAIR = { x: -5.8, y: 0.5, size: 1.22 };
/** The cat, on the seat of the armchair, to the same size. */
export const CAT = { x: ARMCHAIR.x + 0.14 * ARMCHAIR.size, y: ARMCHAIR.y + 0.6 * ARMCHAIR.size };
/** Whether a point is on the cat, or close enough to stroke it. */
export function isOnCat({ x, y }: { x: number; y: number }): boolean {
  const { size } = ARMCHAIR;
  return Math.hypot((x - CAT.x - 0.03 * size) / 0.38, (y - CAT.y - 0.18 * size) / 0.27) < size;
}

/** What's on the floor and the hearth, each with its middle and the height of its foot up the screen. */
export const RUG = { x: -4.45, y: 0.55, half: 1.85 };
export const KNITTING = { x: -6.2, y: 0.12 };
export const FOOTSTOOL = { x: -4.72, y: 0.28, width: 0.84 };
export const SLIPPERS = { x: -5.42, y: 0.16 };
/** The basket of firewood, on the hearth. */
export const BASKET = { x: -3.16, y: 1.47, half: 0.24, height: 0.62 };

/** Whether a point is in the opening of the fireplace, or within a margin of it. */
export function isInFire({ x, y }: { x: number; y: number }, margin = 0): boolean {
  return Math.abs(x - FIRE.x) < FIRE.width / 2 + margin && y > FIRE.bottom - margin && y < FIRE.bottom + FIRE.height + margin;
}

const FRAME = 0.2;

/** The window, for a room of a height: the outside of its frame, and the bar between its small panes and its wide ones. */
export function windowPlace(height: number) {
  const top = height - 0.55;
  return { left: -2.65, right: 2.65, bottom: 1.85, top, frame: FRAME, bar: top - FRAME - (0.6 + (height - LEAST_HEIGHT) * 0.4) - 0.15 };
}

// The tree

/** The room above the trunk for the star. */
const STAR_ROOM = 0.8;
const TALLEST_TRUNK = 6.5;
/** The height of the top of the star, for a room of a height. */
export const starTop = (height: number) => trunkTop(height) + 0.6;
export const trunkTop = (height: number) => Math.min(height - STAR_ROOM, TALLEST_TRUNK);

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
  limb(1, 0, 2.5, -6),
  limb(-1, 0.01, 2.1, -8, 1.2),
  limb(-1, 0.1, 2.45, -4, 0.8),
  limb(1, 0.14, 2.35, -4),
  limb(1, 0.23, 1.5, -3, 1.6),
  limb(-1, 0.24, 2, -1),
  limb(1, 0.33, 2.1, 0, 0.7),
  limb(-1, 0.36, 1.55, 2, 1.3),
  limb(1, 0.45, 1.1, 4, 1, true),
  limb(-1, 0.47, 1.8, 1),
  limb(1, 0.53, 1.65, 4),
  limb(-1, 0.56, 0.95, 8, 1.5),
  limb(1, 0.64, 1.3, 9, 0.8),
  limb(-1, 0.66, 1.35, 11),
  limb(1, 0.73, 0.8, 16, 1.2),
  limb(-1, 0.76, 1, 19),
  limb(1, 0.82, 0.85, 24),
  limb(-1, 0.86, 0.65, 30),
  limb(1, 0.91, 0.6, 38),
  limb(-1, 0.95, 0.5, 48),
  limb(1, 1, 0.4, 58),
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
}

const RED = 0xa32d2d;
const BLUE = 0x185fa5;
const GOLD = 0xd9a520;
const CREAM = 0xeadfc6;
const TEAL = 0x0f6e56;
const PINK = 0xd4537e;
const PURPLE = 0x6a4fa0;

const piece = (kind: Kind, radius: number, color: number): PiecePlan => ({
  kind,
  radius,
  color,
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
  piece("drop", 0.21, TEAL),
  piece("lantern", 0.19, GOLD),
  piece("icicle", 0.22, 0x9aa3ad),
  piece("grapes", 0.2, PURPLE),
  piece("spinner", 0.2, PINK),
  piece("cane", 0.2, RED),
  piece("reflector", 0.2, BLUE),
  piece("bird", 0.16, BLUE),
  piece("bell", 0.24, GOLD),
  piece("bell", 0.24, GOLD),
  piece("garland", 0.07, RED),
  piece("garland", 0.07, GOLD),
  piece("star", 0.32, 0xffcf3f),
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
