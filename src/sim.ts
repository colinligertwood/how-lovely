import {
  Box,
  Circle,
  MouseJoint,
  Polygon,
  RevoluteJoint,
  RopeJoint,
  Vec2,
  World,
  type Body,
  type Contact,
  type Fixture,
} from "planck";
import {
  BEADS,
  BEAD_GAP,
  FIRE,
  HEARTH,
  LEAST_HEIGHT,
  LIMBS,
  MANTEL,
  PIECES,
  RACK,
  RADIO,
  SOFT_FROM,
  ROOM,
  isInFire,
  limbShape,
  trunkTop,
  trunkX,
  type Inside,
  type Kind,
  type LimbPlan,
  type PiecePlan,
} from "./layout";
import { Presents } from "./presents";
import { BEAD, FLOOR, GRAVITY, LIMB, PIECE, PRESENT, STEP } from "./world";

export { STEP };

const MOST_BEND = 0.09;
const STAR_REACH = 0.6;
const RACK_REACH = 0.3;

/** A touch that's shorter than this, in seconds, and hardly moves is a tap. */
const TAP_SECONDS = 0.3;
const TAP_REACH = 0.15;
/** How fast a tapped spinner starts to turn, in radians a second. */
const TWIRL = 16;
const SLOWEST_TWIRL = 1.5;

/** How long the first ornament to fall is alone, how long the others take to let go, and how long the star waits after them, in seconds. */
const FIRST_ALONE = 1.3;
const CASCADE = 1.5;
const STAR_ALONE = 1.4;

/** How long an ornament takes to disappear into the fire, how long it is before it's spat out, and how long it takes to come out, in seconds. */
const GULP = 0.35;
const SPIT_AFTER = 1;
const SPIT = 0.25;
/** How much later each bead of a garland goes in than the one before, in seconds. */
const SLURP = 0.03;
/** Where in the fire ornaments go. */
const MOUTH = new Vec2(FIRE.x, FIRE.bottom + 0.4);

/** While the tree decorates itself: how long each ornament takes to fly up, and how long it is from one to the next, in seconds. */
const RISE_SECONDS = 1.2;
const RISE_GAP = 0.13;
/** How much later each bead of a garland flies up than the one before, in seconds. */
const BEAD_LATER = 0.025;

/** How long a finished tree is left alone, in seconds. */
const ADMIRE_SECONDS = 14;
/** How long the tree behaves itself for its reward, in seconds. */
const REWARD_SECONDS = 11.5;

/** The outlines of the ornaments that aren't round, for one with a radius of 1. */
const OUTLINES: Partial<Record<Kind, [number, number][]>> = {
  drop: [[0.3, 1], [-0.3, 1], [-0.62, 0.1], [-0.2, -0.75], [0, -1], [0.2, -0.75], [0.62, 0.1]],
  spinner: [[0, 1], [-1, 0], [0, -1], [1, 0]],
  cone: [[0.35, 1], [-0.35, 1], [-0.6, 0.3], [0, -1], [0.6, 0.3]],
  grapes: [[0.7, 1], [-0.7, 1], [-0.75, 0.2], [0, -1], [0.75, 0.2]],
  lantern: [[0.45, 1], [-0.45, 1], [-0.65, 0.6], [-0.65, -0.65], [-0.4, -1], [0.4, -1], [0.65, -0.65], [0.65, 0.6]],
  icicle: [[0.15, 1], [-0.15, 1], [-0.15, -1], [0.15, -1]],
  cane: [[0.45, 1], [-0.45, 1], [-0.5, 0.4], [0.2, -1], [0.5, -1]],
  pickle: [[0.25, 1], [-0.25, 1], [-0.45, 0], [-0.3, -1], [0.2, -1], [0.45, 0]],
  bell: [[-1, -1], [1, -1], [0.55, 0.6], [0, 1], [-0.55, 0.6]],
  star: Array.from({ length: 5 }, (_, i) => {
    const angle = Math.PI / 2 + (i * Math.PI * 2) / 5;
    return [Math.cos(angle), Math.sin(angle)];
  }),
};

export interface Limb {
  plan: LimbPlan;
  body: Body;
  joint: RevoluteJoint;
  /** How far the needles hang below the limb, at the trunk. */
  depth: number;
}

export interface Piece {
  plan: PiecePlan;
  /** One body, or one for each bead of a garland. */
  bodies: Body[];
  /** Where it hooks on, in each body's own coordinates. */
  hook: Vec2;
  /** How far round it is, and how fast it's turning, for one that twirls on its string. */
  turn: number;
  twirl: number;
}

/** What an ornament is on: a limb, the top of the tree, a hook under the mantel, or another ornament. */
type Seat = { on: "limb"; limb: Limb } | { on: "top" } | { on: "rack"; hook: number } | { on: "ornament"; host: Body; limb: Limb };

/** A place an ornament can hang. */
export type Spot = Seat & { point: Vec2 };

interface Hang {
  piece: Piece;
  body: Body;
  seat: Seat;
  /** The limb that holds it up, or null when it isn't on one. */
  limb: Limb | null;
  /** Distance along the limb from the trunk. */
  along: number;
  /** Speed along the limb, for one that has started to slide off. */
  sliding: number;
  joint: RevoluteJoint;
}

interface Hold {
  piece: Piece;
  body: Body;
  joint: MouseJoint;
  lift: number;
  since: number;
  from: Vec2;
  /** The furthest it's been moved. */
  moved: number;
  /** Where it was hanging, and the point on what it hung from. */
  was: { seat: Seat; local: Vec2 } | null;
}

/** An ornament that's in the fire, or on its way in or out. */
interface Swallowed {
  since: number;
  /** Where each of its bodies was let go. */
  from: Vec2[];
  isOut: boolean;
}

/** An ornament on its way up to the tree, as the tree decorates itself. */
interface Rise {
  since: number;
  /** Where each of its bodies was, and how far round. */
  from: { point: Vec2; angle: number }[];
  /** Where it will hang, with the place on the limb. */
  places: { body: Body; spot: Spot; local: Vec2 | null }[];
}

interface Flight {
  piece: Piece;
  body: Body;
  limb: Limb;
  local: Vec2;
  lands: number;
}

/** `floorAt` is where on the floor something landed, or null if it landed on something else. `full` comes the first time the tree is finished, and each time after it decorates itself. */
export type SimEvent =
  | { type: "hang"; kind: Kind; size: number }
  | { type: "hit"; kind: Kind; size: number; strength: number; floorAt: number | null }
  | { type: "clink"; size: number }
  | { type: "bob"; size: number }
  | { type: "drop" }
  | { type: "slide" }
  | { type: "hop" }
  | { type: "shiver" }
  | { type: "twirl" }
  | { type: "shake"; inside: Inside; strength: number }
  | { type: "thud"; strength: number; floorAt: number | null }
  | { type: "bulb" }
  | { type: "gulp" }
  | { type: "spit" }
  | { type: "full" };

/**
 * The tree, the presents under it, and its ornaments. The ornaments start on the floor. `dress()`
 * hangs them all, and `undress()` makes them fall.
 */
export class Sim {
  readonly world = new World({ gravity: { x: 0, y: -GRAVITY }, continuousPhysics: false });
  readonly limbs: Limb[] = [];
  readonly pieces: Piece[] = [];
  readonly presents: Presents;

  private readonly ground: Body;
  private readonly floor: Fixture;
  private readonly walls: Body[];
  private readonly hangs: Hang[] = [];
  private readonly holds = new Map<number, Hold>();
  private readonly flights: Flight[] = [];
  private readonly swallowed = new Map<Piece, Swallowed>();
  private readonly rising = new Map<Piece, Rise>();
  /** Ornaments falling through the tree: when each started, and the limbs it has bounced off. */
  private readonly falling = new Map<Body, { since: number; passed: Set<Body>; clinked: Set<Body> }>();
  private readonly pieceOf = new Map<Body, Piece>();
  private readonly quietUntil = new Map<Piece, number>();
  private readonly later: { at: number; run: () => void }[] = [];
  private thudAfter = 0;
  private events: SimEvent[] = [];
  private time = 0;
  /** The sides of the room. */
  private left = ROOM.left;
  private right = ROOM.right;
  private height = LEAST_HEIGHT;
  /** Whether it's only being looked at, before everything falls. */
  private onShow = false;
  /** When the tree was finished, or null while it isn't. */
  private finishedAt: number | null = null;
  /** Whether the tree has been finished before. */
  private wasFull = false;
  /** When its reward is over. */
  private rewardedUntil = 0;
  /** Whether the tree is decorating itself, and when the next ornament goes up. */
  private decorating = false;
  private nextRiseAt = 0;
  /** Whether finishing the tree is to be celebrated even if it has been before. */
  private celebrates = false;
  /** How many more ornaments can be hung on firm wood before the tree gets up to something. */
  private patience: number;

  constructor(private readonly random: () => number = Math.random) {
    this.patience = this.nextPatience() + 2;
    this.ground = this.world.createBody();
    this.floor = this.ground.createFixture(new Box(40, 1, { x: 0, y: -1 }), { friction: 0.5, filterCategoryBits: FLOOR });
    this.walls = [-1, 1].map((side) => this.makeWall(side));
    this.makeMantel();
    for (const plan of LIMBS) this.limbs.push(this.makeLimb(plan));
    this.presents = new Presents(this.world, this.ground, (event) => this.emit(event));
    this.presents.fit(this.left, this.right);
    this.makePieces();
    this.stirPresents();
    this.events = [];
    this.world.on("pre-solve", (contact) => this.beforeContact(contact));
    this.world.on("end-contact", (contact) => this.leftContact(contact));
    this.world.on("post-solve", (contact, impulse) => {
      this.afterContact(contact, Math.max(...impulse.normalImpulses));
    });
  }

  get hungCount(): number {
    return new Set(this.onTree.map((hang) => hang.piece)).size;
  }

  get isFull(): boolean {
    return this.hungCount === this.pieces.length;
  }

  /** Whether it's on the tree. */
  isHung(piece: Piece): boolean {
    return this.onTree.some((hang) => hang.piece === piece);
  }

  isHeld(piece: Piece): boolean {
    return [...this.holds.values()].some((hold) => hold.piece === piece);
  }

  /** How far into the fire an ornament's body is, from 0 to 1. */
  depth(piece: Piece, body: Body): number {
    const inside = this.swallowed.get(piece);
    if (!inside) return 0;
    const time = this.time - inside.since;
    if (inside.isOut) return Math.max(1 - (time - SPIT_AFTER) / SPIT, 0);
    return Math.min(Math.max(time - piece.bodies.indexOf(body) * SLURP, 0) / GULP, 1);
  }

  private get onTree(): Hang[] {
    return this.hangs.filter((hang) => hang.seat.on !== "rack");
  }

  takeEvents(): SimEvent[] {
    const taken = this.events;
    this.events = [];
    return taken;
  }

  /** The height of the top of the trunk. */
  get treeTop(): number {
    return trunkTop(this.height);
  }

  private get topPoint(): Vec2 {
    return new Vec2(trunkX(1), this.treeTop);
  }

  /**
   * Fits everything to a room, from its left side to its right and from the floor to the top.
   * What's on the tree moves with the limb it's on.
   */
  fit(left: number, right: number, height: number) {
    const before = this.topPoint;
    this.left = left;
    this.right = right;
    this.height = height;
    this.walls.forEach((wall, i) => wall.setPosition({ x: i === 0 ? left : right, y: 0 }));

    const rises = new Map<Limb, Vec2>();
    for (const limb of this.limbs) {
      const { x, y, depth } = limbShape(limb.plan, height);
      rises.set(limb, Vec2.sub({ x, y }, limb.body.getPosition()));
      limb.depth = depth;
      limb.body.setPosition({ x, y });
      limb.joint.getLocalAnchorA().set(x, y);
    }
    const rise = ({ seat, limb }: Hang) => {
      if (limb) return rises.get(limb)!;
      return seat.on === "top" ? Vec2.sub(this.topPoint, before) : new Vec2(0, 0);
    };
    for (const hang of this.hangs) if (hang.seat.on === "top") hang.joint.getLocalAnchorA().set(this.topPoint);
    for (const piece of this.pieces) {
      const hangs = this.hangs.filter((hang) => hang.piece === piece);
      piece.bodies.forEach((body, i) => {
        const away = (hang: Hang) => Math.abs(piece.bodies.indexOf(hang.body) - i);
        const nearest = hangs.length > 0 ? hangs.reduce((a, b) => (away(b) < away(a) ? b : a)) : null;
        if (nearest) body.setPosition(Vec2.add(body.getPosition(), rise(nearest)));
        else this.bringInside(body, piece);
      });
    }
    this.presents.fit(left, right);
  }

  private bringInside(body: Body, piece: Piece) {
    const { x, y } = body.getPosition();
    const inside = this.withinSides(x, piece.plan.radius);
    if (inside !== x) body.setPosition({ x: inside, y });
  }

  /** The nearest place to `x` where something of a size isn't past the side of the room. */
  private withinSides(x: number, size: number): number {
    return Math.min(Math.max(x, this.left + size), this.right - size);
  }

  step() {
    this.time += STEP;
    this.springLimbs();
    this.slideHooks();
    this.twirl();
    this.digest();
    this.raise();
    this.presents.step();
    this.world.step(STEP, 8, 4);
    this.land();
    this.passThroughTree();
    for (const next of this.later.filter(({ at }) => at <= this.time)) {
      this.later.splice(this.later.indexOf(next), 1);
      next.run();
    }
    this.admire();
  }

  // Holding

  /**
   * Picks up the ornament nearest to a point, or the present there. `lift` is how far above the
   * pointer an ornament is carried.
   */
  grab(id: number, point: { x: number; y: number }, lift: number): boolean {
    this.release(id);
    const present = this.presents.at(point);
    let best: { piece: Piece; body: Body; distance: number } | null = null;
    for (const piece of this.pieces) {
      if (this.isHeld(piece) || this.swallowed.has(piece) || this.rising.has(piece)) continue;
      for (const body of piece.bodies) {
        const distance = Vec2.distance(body.getPosition(), point) - piece.plan.radius;
        if (distance < (present ? 0 : 0.3) && (!best || distance < best.distance)) best = { piece, body, distance };
      }
    }
    if (!best) {
      if (present) this.presents.grab(id, present, point);
      return present !== null;
    }

    const { piece, body } = best;
    const flight = this.flights.findIndex((f) => f.body === body);
    if (flight >= 0) this.flights.splice(flight, 1);
    this.falling.delete(body);
    const hang = this.hangs.find((h) => h.body === body);
    const was = hang ? { seat: hang.seat, local: Vec2.clone(hang.joint.getLocalAnchorA()) } : null;
    for (const h of this.hangs.filter((h) => h === hang || (h.piece === piece && h.seat.on === "rack"))) this.unhook(h);
    this.setMode(body, piece, "held");
    const mass = piece.bodies.reduce((sum, b) => sum + b.getMass(), 0);
    const joint = this.world.createJoint(
      new MouseJoint(
        { maxForce: 5000 * mass, frequencyHz: 5, dampingRatio: 1 },
        this.ground,
        body,
        body.getWorldPoint(piece.hook),
      ),
    )!;
    this.holds.set(id, { piece, body, joint, lift, since: this.time, from: Vec2.clone(point), moved: 0, was });
    this.move(id, point);
    return true;
  }

  move(id: number, point: { x: number; y: number }) {
    this.presents.move(id, point);
    const hold = this.holds.get(id);
    if (!hold) return;
    hold.moved = Math.max(hold.moved, Vec2.distance(hold.from, point));
    const size = hold.piece.plan.radius;
    hold.joint.setTarget({
      x: this.withinSides(point.x, size),
      y: Math.max(point.y + hold.lift, size * 2.3),
    });
    hold.body.setAwake(true);
  }

  /** Lets go of what's held: onto the tree if it's over it, into the fire if it's over that, and otherwise it drops. A tap leaves it where it was. */
  release(id: number) {
    this.presents.release(id);
    const hold = this.holds.get(id);
    if (!hold) return;
    const spot = this.spotFor(hold);
    this.holds.delete(id);
    this.world.destroyJoint(hold.joint);
    const tapped = this.time - hold.since < TAP_SECONDS && hold.moved < TAP_REACH;
    if (tapped && hold.was) this.putBack(hold.piece, hold.body, hold.was);
    else if (spot) this.placed(this.attach(hold.piece, hold.body, spot));
    else if (isInFire(hold.body.getPosition()) && !this.hangs.some(({ piece }) => piece === hold.piece)) this.swallow(hold.piece);
    else this.fall(hold.body, hold.piece);
  }

  private putBack(piece: Piece, body: Body, { seat, local }: { seat: Seat; local: Vec2 }) {
    const base = seat.on === "limb" ? seat.limb.body : seat.on === "ornament" ? seat.host : this.ground;
    if (seat.on === "ornament" && !this.hangs.some((hang) => hang.body === seat.host)) return this.fall(body, piece);
    this.attach(piece, body, { ...seat, point: base.getWorldPoint(local) });
    this.spin(piece);
  }

  /** Where each held ornament would hang if it were let go now. */
  spots(): Spot[] {
    return [...this.holds.values()].flatMap((hold) => this.spotFor(hold) ?? []);
  }

  /** Hangs an ornament part of the way along a limb, from 0 at the trunk to 1 at the tip. */
  hang(piece: Piece, limb: Limb, fraction: number) {
    const local = { x: limb.plan.dir * limb.plan.length * fraction, y: 0 };
    this.gather(piece, limb.body.getWorldPoint(local));
    this.placed(this.attach(piece, piece.bodies[0]!, { on: "limb", limb, point: limb.body.getWorldPoint(local) }));
  }

  /** Puts an ornament on the very top. */
  top(piece: Piece) {
    this.gather(piece, this.topPoint);
    this.placed(this.attach(piece, piece.bodies[0]!, { on: "top", point: this.topPoint }));
  }

  /** Hangs everything, spread evenly over the tree, to be looked at until `undress()`. */
  dress() {
    this.onShow = true;
    const taken: Vec2[] = [];
    const largestFirst = [...this.pieces].sort((a, b) => b.plan.radius - a.plan.radius);
    for (const piece of largestFirst) {
      let isGathered = false;
      for (const { body, spot } of this.placesFor(piece, taken)) {
        if (!isGathered) this.gather(piece, spot.point);
        isGathered = true;
        this.attach(piece, body, spot);
        if (spot.on === "limb" && piece.plan.kind !== "garland") taken.push(spot.point);
      }
    }
    this.events = [];
  }

  /**
   * The tree decorates itself: every ornament that isn't on it flies up and hangs, with the star
   * last. A `full` event always follows, and comes at once if the tree is already finished.
   */
  decorate() {
    if (this.onShow || this.decorating) return;
    if (this.isFull) {
      this.celebrate();
      return;
    }
    this.decorating = this.celebrates = true;
    this.nextRiseAt = this.time + 0.5;
    for (const hang of this.hangs) hang.sliding = 0;
    this.shiver();
  }

  /** While the tree is decorating itself, sends up the next ornament when it's time, and moves the ones on their way. */
  private raise() {
    for (const [piece, rise] of this.rising) this.carryUp(piece, rise);
    if (!this.decorating) return;
    if (this.isFull) {
      this.decorating = false;
      return;
    }
    if (this.time < this.nextRiseAt) return;
    const onTree = new Set(this.onTree.map((hang) => hang.piece));
    const left = this.pieces.filter((piece) => !onTree.has(piece));
    const isFree = (piece: Piece) =>
      !this.rising.has(piece) && !this.swallowed.has(piece) && !this.isHeld(piece) && !this.flights.some((flight) => flight.piece === piece);
    const next = left
      .filter((piece) => isFree(piece) && (piece.plan.kind !== "star" || left.length === 1))
      .reduce<Piece | null>((best, piece) => (best && best.plan.radius >= piece.plan.radius ? best : piece), null);
    if (!next) return;
    this.nextRiseAt = this.time + RISE_GAP;
    const taken = [...this.onTree.map(({ joint }) => joint.getAnchorB()), ...[...this.rising.values()].flatMap(({ places }) => places.map(({ spot }) => spot.point))];
    for (const hang of this.hangs.filter((h) => h.piece === next)) this.unhook(hang);
    this.rising.set(next, {
      since: this.time,
      from: next.bodies.map((body) => ({ point: Vec2.clone(body.getPosition()), angle: Math.atan2(Math.sin(body.getAngle()), Math.cos(body.getAngle())) })),
      places: [...this.placesFor(next, taken)].map(({ body, spot }) => ({
        body,
        spot,
        local: spot.on === "limb" ? Vec2.clone(spot.limb.body.getLocalPoint(spot.point)) : null,
      })),
    });
    for (const body of next.bodies) {
      this.falling.delete(body);
      this.setMode(body, next, "flying");
    }
  }

  /** Moves an ornament along its way up to the tree, and hangs it when it's there. */
  private carryUp(piece: Piece, { since, from, places }: Rise) {
    // The limbs move, so where it's going does too.
    for (const { spot, local } of places) spot.point = spot.on === "limb" && local ? Vec2.clone(spot.limb.body.getWorldPoint(local)) : this.topPoint;
    const { kind, radius } = piece.plan;
    const above = { bird: radius + 0.05, star: radius * 0.75, garland: 0 }[kind as string] ?? -piece.hook.y;
    const hooks = places.map(({ body, spot }) => ({ i: piece.bodies.indexOf(body), point: spot.point }));
    piece.bodies.forEach((body, i) => {
      const { point, angle } = from[i]!;
      const part = Math.min(Math.max((this.time - since - i * BEAD_LATER) / RISE_SECONDS, 0), 1);
      const eased = part ** 2 * (3 - 2 * part);
      const end = Vec2.add(betweenHooks(hooks, i), { x: 0, y: above });
      const arc = { x: 0, y: 1.6 * eased * (1 - eased) };
      body.setPosition(Vec2.add(Vec2.add(point, Vec2.mul(Vec2.sub(end, point), eased)), arc));
      body.setAngle(angle * (1 - eased));
      body.setLinearVelocity({ x: 0, y: 0 });
      body.setAngularVelocity(0);
    });
    if (this.time - since < RISE_SECONDS + (piece.bodies.length - 1) * BEAD_LATER) return;
    this.rising.delete(piece);
    for (const body of piece.bodies) this.setMode(body, piece, "loose");
    for (const { body, spot } of places) this.attach(piece, body, spot);
  }

  /**
   * Where an ornament could hang, well clear of the places that are taken: the clearest of some
   * places on the firm part of the limbs. The star goes on the top, and a garland is hooked on at
   * both ends and in the middle.
   */
  private *placesFor(piece: Piece, taken: Vec2[]): Generator<{ body: Body; spot: Spot }> {
    const { bodies, plan } = piece;
    if (plan.kind === "star") {
      yield { body: bodies[0]!, spot: { on: "top", point: this.topPoint } };
      return;
    }
    const clearance = (point: Vec2) => Math.min(...taken.map((other) => Vec2.distance(point, other)), Infinity);
    let last: Vec2 | undefined;
    for (const body of plan.kind === "garland" ? [0, BEADS / 2, BEADS - 1].map((i) => bodies[i]!) : bodies) {
      const places = Array.from({ length: 60 }, () => {
        const limb = this.pick(this.limbs)!;
        const { dir, length } = limb.plan;
        const point = Vec2.clone(limb.body.getWorldPoint({ x: dir * length * (0.15 + this.random() * 0.6), y: 0 }));
        const isInside = this.withinSides(point.x, 0.3) === point.x;
        const room = last ? -Math.abs(Vec2.distance(point, last) - 1.2) : clearance(point);
        return { limb, point, room: isInside ? room : -Infinity };
      });
      const { limb, point } = places.reduce((a, b) => (b.room > a.room ? b : a));
      yield { body, spot: { on: "limb", limb, point } };
      last = point;
    }
  }

  /** One ornament lets go of a dressed tree. Then the tree shivers, and all the rest come down, with the star last. */
  undress() {
    if (!this.onShow) return;
    this.onShow = false;
    const [star, rest] = [this.pieces.filter(({ plan }) => plan.kind === "star"), this.pieces.filter(({ plan }) => plan.kind !== "star")];
    const first = this.pick(rest.filter(({ plan }) => plan.kind === "bauble"));
    const drop = (piece: Piece, isHeard: boolean) => {
      const hangs = this.hangs.filter((hang) => hang.piece === piece && hang.seat.on !== "rack");
      if (hangs.length === 0) return;
      for (const hang of hangs) {
        if (hang.limb) this.kick(hang.limb, -0.15);
        this.unhook(hang);
      }
      for (const body of piece.bodies) this.fall(body, piece);
      piece.bodies[0]!.setLinearVelocity({ x: (this.random() - 0.5) * 2.4, y: 0.6 + this.random() });
      piece.bodies[0]!.setAngularVelocity((this.random() - 0.5) * 8);
      if (isHeard) this.emit({ type: "drop" });
    };
    if (first) drop(first, true);
    this.after(FIRST_ALONE, () => this.shiver());
    rest.forEach((piece, i) => this.after(FIRST_ALONE + 0.35 + this.random() * CASCADE, () => drop(piece, i % 6 === 0)));
    for (const piece of star) this.after(FIRST_ALONE + CASCADE + STAR_ALONE, () => drop(piece, true));
  }

  private gather(piece: Piece, point: Vec2) {
    for (const hang of this.hangs.filter((h) => h.piece === piece)) this.unhook(hang);
    piece.bodies.forEach((body, i) => {
      body.setPosition({ x: point.x, y: point.y - (i % 2) * 0.2 });
      body.setLinearVelocity({ x: 0, y: 0 });
    });
  }

  private swallow(piece: Piece) {
    for (const body of piece.bodies) this.setMode(body, piece, "held");
    this.swallowed.set(piece, { since: this.time, from: piece.bodies.map((body) => Vec2.clone(body.getPosition())), isOut: false });
    this.emit({ type: "gulp" });
  }

  /** The fire takes in the ornaments that are dropped in it, and after a moment spits each one out on to the rug. */
  private digest() {
    for (const [piece, inside] of this.swallowed) {
      const time = this.time - inside.since;
      if (inside.isOut) {
        if (time > SPIT_AFTER + SPIT) this.swallowed.delete(piece);
        continue;
      }
      const isDone = time > SPIT_AFTER;
      const speed = { x: (this.random() < 0.5 ? -1 : 1) * (0.5 + this.random() * 1.1), y: 2.6 + this.random() * 0.8 };
      piece.bodies.forEach((body, i) => {
        const from = inside.from[i]!;
        const depth = this.depth(piece, body);
        body.setPosition(Vec2.add(from, Vec2.mul(Vec2.sub(MOUTH, from), depth)));
        body.setLinearVelocity(isDone ? { x: speed.x + (this.random() - 0.5) * 0.2, y: speed.y } : { x: 0, y: 0 });
        body.setAngularVelocity(isDone ? -speed.x * 7 : 5 * depth);
        if (isDone) this.setMode(body, piece, "loose");
      });
      if (!isDone) continue;
      inside.isOut = true;
      this.emit({ type: "spit" });
    }
  }

  private spotFor(hold: Hold): Spot | null {
    const hook = hold.joint.getTarget();
    const { kind, radius } = hold.piece.plan;
    if (kind === "star") {
      const point = this.topPoint;
      const seated = Vec2.add(point, { x: 0, y: radius * 1.9 });
      if (Vec2.distance(seated, hook) < STAR_REACH) return { on: "top", point };
    }
    if (kind === "cane") {
      const spot = this.ornamentUnder(hook);
      if (spot) return spot;
    }
    if (kind !== "star" && kind !== "garland" && kind !== "bird") {
      const free = RACK.xs.findIndex(
        (x, i) =>
          Vec2.distance({ x, y: RACK.y }, hook) < RACK_REACH &&
          !this.hangs.some(({ seat }) => seat.on === "rack" && seat.hook === i),
      );
      if (free >= 0) return { on: "rack", hook: free, point: new Vec2(RACK.xs[free]!, RACK.y) };
    }
    let best: Limb | null = null;
    let nearest = Infinity;
    for (const limb of this.limbs) {
      const { depth } = limb;
      const { dir, length } = limb.plan;
      const { x, y } = limb.body.getPosition();
      const angle = limb.body.getAngle();
      const fraction = ((hook.x - x) * dir) / (length * Math.cos(angle));
      if (fraction < 0 || fraction > 1) continue;
      const below = y + (hook.x - x) * Math.tan(angle) - hook.y;
      // A bird comes down on to a limb from above.
      if (below < (kind === "bird" ? -0.6 : -0.2) || below > depth * (1.2 - fraction * 0.8)) continue;
      if (Math.abs(below) < nearest) {
        nearest = Math.abs(below);
        best = limb;
      }
    }
    return best && { on: "limb", limb: best, point: Vec2.clone(hook) };
  }

  /** The bottom of an ornament on the tree, for a candy cane at a point to hook on to. */
  private ornamentUnder(point: Vec2): Spot | null {
    for (const { seat, limb, body, piece } of this.hangs) {
      const { kind, radius } = piece.plan;
      if (seat.on !== "limb" || !limb || kind === "garland" || kind === "cane") continue;
      if (Vec2.distance(body.getPosition(), point) > radius) continue;
      return { on: "ornament", host: body, limb, point: body.getWorldPoint({ x: 0, y: -radius * 0.9 }) };
    }
    return null;
  }

  private attach(piece: Piece, body: Body, spot: Spot): Hang {
    this.falling.delete(body);
    this.setMode(body, piece, "hung");
    const { point, ...seat } = spot;
    const limb = "limb" in seat ? seat.limb : null;
    const { kind, radius, mass } = piece.plan;
    let joint: RevoluteJoint;
    const still = { enableLimit: true, lowerAngle: -0.03, upperAngle: 0.03 };
    if (seat.on === "top") {
      body.setAngle(0);
      body.setPosition(Vec2.add(point, { x: 0, y: radius * 0.75 }));
      joint = this.world.createJoint(new RevoluteJoint(still, this.ground, body, point))!;
    } else if (kind === "bird" && seat.on === "limb") {
      const perch = seat.limb.body.getWorldPoint({ x: seat.limb.body.getLocalPoint(point).x, y: 0.05 });
      body.setAngle(0);
      body.setPosition(Vec2.add(perch, { x: 0, y: radius }));
      joint = this.world.createJoint(new RevoluteJoint(still, seat.limb.body, body, perch))!;
    } else {
      const base = seat.on === "limb" ? seat.limb.body : seat.on === "ornament" ? seat.host : this.ground;
      body.setPosition(Vec2.sub(point, body.getWorldVector(piece.hook)));
      joint = this.world.createJoint(new RevoluteJoint({}, base, body, point))!;
    }
    const along = limb ? Math.max(limb.body.getLocalPoint(joint.getAnchorB()).x * limb.plan.dir, 0) : 0;
    if (limb) {
      const nudge = -limb.plan.dir * (along / limb.plan.length) * Math.min(mass, 0.5) * 0.9;
      limb.body.setAngularVelocity(limb.body.getAngularVelocity() + nudge);
    }
    body.setLinearVelocity({ x: 0, y: 0 });
    body.setAngularVelocity(limb ? (this.random() - 0.5) * 1.5 : 0);
    const hang: Hang = { piece, body, seat, limb, along, sliding: 0, joint };
    this.hangs.push(hang);
    this.emit({ type: "hang", kind: piece.plan.kind, size: piece.plan.radius });
    return hang;
  }

  private unhook(hang: Hang) {
    this.world.destroyJoint(hang.joint);
    this.hangs.splice(this.hangs.indexOf(hang), 1);
    this.setMode(hang.body, hang.piece, "loose");
    for (const hooked of this.hangs.filter(({ seat }) => seat.on === "ornament" && seat.host === hang.body)) {
      this.unhook(hooked);
      this.fall(hooked.body, hooked.piece);
    }
  }

  /** Lets an ornament fall, bouncing off some of the limbs on the way down. */
  private fall(body: Body, piece: Piece) {
    this.bringInside(body, piece);
    this.setMode(body, piece, "falling");
    this.falling.set(body, { since: this.time, passed: new Set(), clinked: new Set() });
  }

  private setMode(body: Body, piece: Piece, mode: "loose" | "falling" | "held" | "hung" | "flying") {
    const bead = piece.plan.kind === "garland";
    const solid = FLOOR | PRESENT;
    const touches = { loose: bead ? solid : solid | PIECE, falling: bead ? solid : solid | PIECE | LIMB };
    for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
      fixture.setFilterData({
        groupIndex: 0,
        categoryBits: bead ? BEAD : PIECE,
        maskBits: mode === "loose" || mode === "falling" ? touches[mode] : 0,
      });
    }
    body.setGravityScale(mode === "falling" ? 0.6 : 1);
    body.setAngularDamping(mode === "held" || mode === "hung" ? 1.6 : 0.6);
    body.setAwake(true);
  }

  // Mischief

  /**
   * Something has been hung by hand. On the soft end of a limb it always causes a small
   * problem; elsewhere the tree gets up to something only now and then.
   */
  private placed(hang: Hang) {
    const { seat, limb, piece } = hang;
    if (this.isGood || seat.on === "rack") return;
    // An icicle weighs too little for the soft end to notice.
    const tip = seat.on === "limb" && piece.plan.kind !== "icicle" && hang.along / seat.limb.plan.length > SOFT_FROM;
    const soft = tip || (seat.on === "limb" && seat.limb.plan.grumpy && this.random() < 0.5);
    if (soft) {
      this.emit({ type: "bob", size: limb!.plan.length });
      this.kick(limb!, 0.5);
      this.after(0.7 + this.random() * 0.5, () => this.softProblem(hang));
      return;
    }
    this.patience -= 1;
    if (this.patience > 0) return;
    this.patience = this.nextPatience();
    this.after(0.5 + this.random() * 1.4, () => this.surprise(hang));
  }

  private softProblem(hang: Hang) {
    if (this.isGood || !this.hangs.includes(hang)) return;
    const choice = this.random();
    if (choice < 0.35) this.slideOff(hang);
    else if (choice < 0.7) this.hop(hang);
    else if (!this.dropOne(hang)) this.slideOff(hang);
  }

  private surprise(cause: Hang) {
    if (this.isGood) return;
    const choice = this.random();
    if (choice < 0.6) {
      this.dropOne(cause);
    } else if (choice < 0.85) {
      const other = this.pick(this.others(cause).filter((hang) => hang.seat.on === "limb" && hang.piece.plan.kind !== "garland"));
      if (other) this.hop(other);
    } else {
      this.shiver();
    }
  }

  /** One ornament lets go, somewhere other than where the last was hung. */
  private dropOne(cause?: Hang): boolean {
    const hang = this.pick(this.others(cause));
    if (!hang) return false;
    this.letGo(hang);
    return true;
  }

  private letGo(hang: Hang) {
    this.unhook(hang);
    this.fall(hang.body, hang.piece);
    hang.body.setLinearVelocity({ x: (this.random() - 0.5) * 1.6, y: 1 });
    if (hang.limb) this.kick(hang.limb, -0.25);
    this.emit({ type: "drop" });
  }

  private slideOff(hang: Hang) {
    hang.sliding = 0.25;
    this.emit({ type: "slide" });
  }

  /** A limb tosses an ornament in an arc, to hang somewhere else on the tree. */
  private hop(hang: Hang) {
    const target = this.freeSpot(hang);
    if (!target || hang.piece.plan.kind === "garland") return this.slideOff(hang);
    if (hang.limb) this.kick(hang.limb, -0.7);
    this.unhook(hang);
    const { body, piece } = hang;
    this.setMode(body, piece, "flying");
    const end = Vec2.sub(target.limb.body.getWorldPoint(target.local), piece.hook);
    const start = body.getPosition();
    const seconds = 1.1 + Math.abs(end.x - start.x) * 0.06 + Math.max(0, end.y - start.y) * 0.05;
    body.setAngle(0);
    body.setLinearDamping(0);
    body.setLinearVelocity({
      x: (end.x - start.x) / seconds,
      y: (end.y - start.y) / seconds + (GRAVITY * seconds) / 2,
    });
    body.setAngularVelocity(0);
    this.flights.push({ body, piece, ...target, lands: this.time + seconds });
    this.emit({ type: "hop" });
  }

  /** Every limb ripples, from the bottom to the top, and nothing falls. */
  shiver() {
    this.emit({ type: "shiver" });
    this.limbs.forEach((limb, i) => this.after(i * 0.03, () => this.kick(limb, 0.4)));
  }

  private celebrate() {
    this.wasFull = true;
    this.celebrates = false;
    this.rewardedUntil = this.time + REWARD_SECONDS;
    this.emit({ type: "full" });
  }

  /** Whether the tree is behaving itself: while it's decorating itself, and once it's finished, until its reward is over. */
  private get isGood(): boolean {
    return this.decorating || (this.isFull && (!this.wasFull || this.celebrates || this.time < this.rewardedUntil));
  }

  /** A finished tree is left to be admired, then one ornament lets go. */
  private admire() {
    if (!this.isFull || this.onShow) {
      this.finishedAt = null;
      this.rewardedUntil = 0;
      return;
    }
    if (this.finishedAt !== null) return;
    const finished = this.time;
    this.finishedAt = finished;
    this.after(1.2, () => {
      if ((this.wasFull && !this.celebrates) || this.finishedAt !== finished) return;
      this.celebrate();
    });
    this.after(ADMIRE_SECONDS, () => {
      if (this.finishedAt !== finished) return;
      const only = this.others().filter((hang) => this.hangs.filter((h) => h.piece === hang.piece).length === 1);
      const hang = this.pick(only) ?? this.onTree[0]!;
      for (const same of this.hangs.filter((h) => h.piece === hang.piece && h !== hang)) this.unhook(same);
      this.letGo(hang);
    });
  }

  /** What the tree could play with: everything on it but what was just hung, and what holds up a candy cane. */
  private others(cause?: Hang): Hang[] {
    return this.onTree.filter((hang) => hang.piece !== cause?.piece && hang.sliding === 0 && !this.isHost(hang));
  }

  private isHost({ body }: Hang): boolean {
    return this.hangs.some(({ seat }) => seat.on === "ornament" && seat.host === body);
  }

  /** A place on a firm part of another limb, clear of the other ornaments. */
  private freeSpot(hang: Hang): { limb: Limb; local: Vec2 } | null {
    for (let i = 0; i < 20; i++) {
      const limb = this.pick(this.limbs.filter((l) => l !== hang.limb))!;
      const local = new Vec2(limb.plan.dir * limb.plan.length * (0.2 + this.random() * 0.5), 0);
      const point = limb.body.getWorldPoint(local);
      const clear = this.hangs.every((other) => Vec2.distance(other.joint.getAnchorB(), point) > 0.6);
      if (clear) return { limb, local };
    }
    return null;
  }

  private kick(limb: Limb, strength: number) {
    limb.body.setAngularVelocity(limb.body.getAngularVelocity() - limb.plan.dir * strength);
  }

  /** Now and then a present stirs by itself. */
  private stirPresents() {
    this.after(40 + this.random() * 60, () => {
      this.presents.stir(this.random);
      this.stirPresents();
    });
  }

  private spin(piece: Piece) {
    if (piece.plan.kind !== "spinner") return;
    piece.twirl = TWIRL;
    this.emit({ type: "twirl" });
  }

  private nextPatience(): number {
    return 3 + Math.floor(this.random() * 4);
  }

  private pick<T>(from: T[]): T | undefined {
    return from[Math.floor(this.random() * from.length)];
  }

  private after(seconds: number, run: () => void) {
    this.later.push({ at: this.time + seconds, run });
  }

  // Movement

  private springLimbs() {
    for (const { plan, body } of this.limbs) {
      const inertia = body.getInertia();
      const stiffness = 65 * plan.length * plan.stiffness;
      const bend = body.getAngle() - plan.dir * plan.tilt;
      const damping = 0.35 * Math.sqrt(stiffness * inertia);
      body.applyTorque(-stiffness * bend - damping * body.getAngularVelocity());
    }
  }

  /** Twirling slows down, and stops with the front showing. */
  private twirl() {
    for (const piece of this.pieces) {
      if (piece.twirl === 0) continue;
      piece.twirl = Math.max(piece.twirl * (1 - STEP * 0.7), SLOWEST_TWIRL);
      piece.turn += piece.twirl * STEP;
      if (piece.twirl === SLOWEST_TWIRL && Math.sin(piece.turn / 2) ** 2 < 0.01) piece.twirl = piece.turn = 0;
    }
  }

  private slideHooks() {
    for (const hang of [...this.hangs]) {
      if (!this.hangs.includes(hang) || !hang.limb || hang.sliding === 0) continue;
      hang.sliding += 0.9 * STEP;
      hang.along += hang.sliding * STEP;
      const { x } = hang.joint.getAnchorB();
      if (hang.along >= hang.limb.plan.length || this.withinSides(x, hang.piece.plan.radius) !== x) {
        this.unhook(hang);
        this.fall(hang.body, hang.piece);
        this.kick(hang.limb, -0.4);
        this.emit({ type: "bob", size: hang.limb.plan.length });
      } else {
        hang.joint.getLocalAnchorA().x = hang.limb.plan.dir * hang.along;
      }
    }
  }

  private land() {
    for (const flight of this.flights.filter(({ lands }) => lands <= this.time)) {
      this.flights.splice(this.flights.indexOf(flight), 1);
      const { piece, body, limb, local } = flight;
      this.attach(piece, body, { on: "limb", limb, point: limb.body.getWorldPoint(local) });
      this.kick(limb, 0.3);
    }
  }

  /** A falling ornament sets the ones it passes swinging, and stops touching limbs near the floor. */
  private passThroughTree() {
    for (const [body, fall] of this.falling) {
      const position = body.getPosition();
      if (position.y < 1 || this.time - fall.since > 6) {
        this.falling.delete(body);
        this.setMode(body, this.pieceOf.get(body)!, "loose");
        continue;
      }
      const size = this.pieceOf.get(body)!.plan.radius;
      for (const hang of this.hangs) {
        if (!hang.limb || fall.clinked.has(hang.body)) continue;
        if (Vec2.distance(hang.body.getPosition(), position) > hang.piece.plan.radius + size) continue;
        fall.clinked.add(hang.body);
        hang.body.setAngularVelocity(Math.sign(body.getLinearVelocity().x || 1) * 2.5);
        this.emit({ type: "clink", size: hang.piece.plan.radius });
        this.spin(hang.piece);
      }
    }
  }

  // Contacts

  private parts(contact: Contact): { limb: Body; piece: Body } | null {
    const [a, b] = [contact.getFixtureA(), contact.getFixtureB()];
    if (a.getFilterCategoryBits() === LIMB) return { limb: a.getBody(), piece: b.getBody() };
    if (b.getFilterCategoryBits() === LIMB) return { limb: b.getBody(), piece: a.getBody() };
    return null;
  }

  private beforeContact(contact: Contact) {
    const parts = this.parts(contact);
    if (!parts) return;
    const fall = this.falling.get(parts.piece);
    if (!fall || fall.passed.has(parts.limb)) contact.setEnabled(false);
    else if (parts.piece.getLinearVelocity().y > -0.8) {
      fall.passed.add(parts.limb);
      contact.setEnabled(false);
    }
  }

  private leftContact(contact: Contact) {
    const parts = this.parts(contact);
    if (parts) this.falling.get(parts.piece)?.passed.add(parts.limb);
  }

  private afterContact(contact: Contact, impulse: number) {
    const fixtures = [contact.getFixtureA(), contact.getFixtureB()];
    const isOnFloor = fixtures.includes(this.floor);
    for (const fixture of fixtures) {
      const body = fixture.getBody();
      const floorAt = isOnFloor ? body.getPosition().x : null;
      const piece = this.pieceOf.get(body);
      const strength = impulse / body.getMass();
      if (fixture.getFilterCategoryBits() === PRESENT && strength > 1 && this.time > this.thudAfter) {
        this.thudAfter = this.time + 0.12;
        this.emit({ type: "thud", strength: Math.min(strength / 6, 1), floorAt });
      }
      if (!piece) continue;
      if (strength < 0.9 || (this.quietUntil.get(piece) ?? 0) > this.time) continue;
      this.quietUntil.set(piece, this.time + 0.09);
      const { kind, radius } = piece.plan;
      this.emit({ type: "hit", kind, size: radius, strength: Math.min(strength / 9, 1), floorAt });
    }
  }

  private emit(event: SimEvent) {
    this.events.push(event);
  }

  // Making things

  private makeWall(side: number): Body {
    const wall = this.world.createBody({ position: { x: side < 0 ? this.left : this.right, y: 0 } });
    wall.createFixture(new Box(1, 20, { x: side, y: 18 }), { friction: 0.2, filterCategoryBits: FLOOR });
    return wall;
  }

  /** The shelf over the fire, with the radio on it, and a low lip at each end so that nothing rolls off. */
  private makeMantel() {
    const { y, width, lip } = MANTEL;
    const shapes = [
      new Box(width / 2, 0.1, { x: HEARTH.x, y: y - 0.1 }),
      ...[-1, 1].map((side) => new Box(0.02, lip / 2 + 0.04, { x: HEARTH.x + (side * width) / 2, y: y + lip / 2 })),
      new Box(RADIO.width / 2, RADIO.height / 2, RADIO),
    ];
    for (const shape of shapes) this.ground.createFixture(shape, { friction: 0.8, filterCategoryBits: FLOOR });
  }

  private makeLimb(plan: LimbPlan): Limb {
    const { dir, length } = plan;
    const { x, y, depth } = limbShape(plan, this.height);
    const root = { x, y };
    const angle = dir * plan.tilt;
    const body = this.world.createBody({
      type: "dynamic",
      position: root,
      angle,
      gravityScale: 0,
      allowSleep: false,
    });
    body.createFixture(
      new Polygon([
        { x: 0, y: -0.06 },
        { x: 0, y: 0.06 },
        { x: dir * length, y: 0.02 },
        { x: dir * length, y: -0.02 },
      ]),
      { density: 1.6, friction: 0.05, restitution: 0.4, filterCategoryBits: LIMB, filterMaskBits: PIECE },
    );
    const joint = this.world.createJoint(
      new RevoluteJoint(
        { enableLimit: true, lowerAngle: -MOST_BEND, upperAngle: MOST_BEND },
        this.ground,
        body,
        root,
      ),
    )!;
    return { plan, body, joint, depth };
  }

  private makePieces() {
    PIECES.forEach((plan, i) => {
      const [x, y] = [((i % 11) - 5) * 0.42, 1.3 + Math.floor(i / 11) * 0.5];
      const piece = plan.kind === "garland" ? this.makeGarland(plan, x, y) : this.makeSolid(plan, x, y);
      this.pieces.push(piece);
      for (const body of piece.bodies) {
        this.pieceOf.set(body, piece);
        this.setMode(body, piece, "loose");
      }
    });
  }

  private makeSolid(plan: PiecePlan, x: number, y: number): Piece {
    const body = this.world.createBody({ type: "dynamic", position: { x, y } });
    const r = plan.radius;
    const outline = OUTLINES[plan.kind];
    const shape = outline ? new Polygon(outline.map(([a, b]) => ({ x: a * r, y: b * r }))) : new Circle(r);
    body.createFixture(shape, { density: 1, friction: 0.35, restitution: outline ? 0.25 : 0.5 });
    body.getFixtureList()!.setDensity(plan.mass / body.getMass());
    body.resetMassData();
    return { plan, bodies: [body], hook: new Vec2(0, r + 0.05), turn: 0, twirl: 0 };
  }

  private makeGarland(plan: PiecePlan, x: number, y: number): Piece {
    const bodies = Array.from({ length: BEADS }, (_, i) => {
      const position = { x: x + (i - BEADS / 2) * 0.03, y: y - Math.abs(i - BEADS / 2) * 0.08 };
      const body = this.world.createBody({ type: "dynamic", position, linearDamping: 0.5 });
      body.createFixture(new Circle(plan.radius), {
        density: plan.mass / BEADS / (Math.PI * plan.radius ** 2),
        friction: 0.6,
        restitution: 0.2,
      });
      return body;
    });
    for (let i = 1; i < BEADS; i++) {
      const [bodyA, bodyB] = [bodies[i - 1]!, bodies[i]!];
      const middle = { x: 0, y: 0 };
      this.world.createJoint(new RopeJoint({ bodyA, bodyB, localAnchorA: middle, localAnchorB: middle, maxLength: BEAD_GAP }));
    }
    return { plan, bodies, hook: new Vec2(0, 0), turn: 0, twirl: 0 };
  }
}

/** Where a bead of a garland goes, on one of its hooks or in the sag between two. */
function betweenHooks(hooks: { i: number; point: Vec2 }[], i: number): Vec2 {
  const after = hooks.findIndex((hook) => hook.i >= i);
  const [a, b] = [hooks[Math.max(after - 1, 0)]!, hooks[after]!];
  if (b.i === i) return b.point;
  const part = (i - a.i) / (b.i - a.i);
  return Vec2.add(Vec2.add(a.point, Vec2.mul(Vec2.sub(b.point, a.point), part)), { x: 0, y: -1.6 * part * (1 - part) });
}
