import {
  Box,
  Circle,
  DistanceJoint,
  MouseJoint,
  Polygon,
  RevoluteJoint,
  Vec2,
  World,
  type Body,
  type Contact,
} from "planck";
import {
  BULBS,
  BULB_GAP,
  CRATE,
  LEAST_HEIGHT,
  LIMBS,
  PIECES,
  SOFT_FROM,
  VIEW_WIDTH,
  limbShape,
  trunkTop,
  type Kind,
  type LimbPlan,
  type PiecePlan,
} from "./layout";

export const STEP = 1 / 120;

const GRAVITY = 10;

const FLOOR = 1;
const LIMB = 2;
const PIECE = 4;
const BULB = 8;

const REST_DROOP = 0.2;
const MOST_BEND = 0.09;
const STAR_REACH = 0.6;

/** How long a finished tree is left alone, in seconds. */
const ADMIRE_SECONDS = 9;

export interface Limb {
  plan: LimbPlan;
  body: Body;
  joint: RevoluteJoint;
  /** How far the needles hang below the limb, at the trunk. */
  depth: number;
}

export interface Piece {
  plan: PiecePlan;
  /** One body, or one for each bulb of a string of lights. */
  bodies: Body[];
  /** Where it hooks on, in each body's own coordinates. */
  hook: Vec2;
}

interface Hang {
  piece: Piece;
  body: Body;
  /** The limb it's on, or null at the top of the tree. */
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
}

interface Flight {
  piece: Piece;
  body: Body;
  limb: Limb;
  local: Vec2;
  lands: number;
}

/** A place an ornament can hang: a point on a limb, or the top of the tree. */
export interface Spot {
  limb: Limb | null;
  point: Vec2;
}

export type SimEvent =
  | { type: "hang"; kind: Kind; size: number }
  | { type: "hit"; kind: Kind; size: number; strength: number }
  | { type: "clink"; size: number }
  | { type: "bob"; size: number }
  | { type: "drop" }
  | { type: "slide" }
  | { type: "hop" }
  | { type: "shiver" }
  | { type: "full" };

/** Whether a point is in a crate, or less than a distance above one. */
function overCrate({ x, y }: Vec2, above: number): boolean {
  return y < CRATE.height + above && CRATE.xs.some((crate) => Math.abs(x - crate) < CRATE.width / 2);
}

/** The tree, its ornaments, and the crates they come in. */
export class Sim {
  readonly world = new World({ gravity: { x: 0, y: -GRAVITY } });
  readonly limbs: Limb[] = [];
  readonly pieces: Piece[] = [];

  private readonly ground: Body;
  private readonly walls: Body[];
  private readonly hangs: Hang[] = [];
  private readonly holds = new Map<number, Hold>();
  private readonly flights: Flight[] = [];
  /** Ornaments falling through the tree: when each started, and the limbs it has bounced off. */
  private readonly falling = new Map<Body, { since: number; passed: Set<Body>; clinked: Set<Body> }>();
  private readonly pieceOf = new Map<Body, Piece>();
  private readonly quietUntil = new Map<Piece, number>();
  private readonly later: { at: number; run: () => void }[] = [];
  private events: SimEvent[] = [];
  private time = 0;
  private halfWidth = VIEW_WIDTH / 2;
  private height = LEAST_HEIGHT;
  /** When the tree was finished, or null while it isn't. */
  private finishedAt: number | null = null;
  /** How many more ornaments can be hung on firm wood before the tree gets up to something. */
  private patience: number;

  constructor(private readonly random: () => number = Math.random) {
    this.patience = this.nextPatience() + 2;
    this.ground = this.world.createBody();
    this.ground.createFixture(new Box(40, 1, { x: 0, y: -1 }), { friction: 0.5, filterCategoryBits: FLOOR });
    this.walls = [-1, 1].map((side) => this.makeWall(side));
    this.makeCrates();
    for (const plan of LIMBS) this.limbs.push(this.makeLimb(plan));
    this.makePieces();
    this.world.on("pre-solve", (contact) => this.beforeContact(contact));
    this.world.on("end-contact", (contact) => this.leftContact(contact));
    this.world.on("post-solve", (contact, impulse) => {
      this.afterContact(contact, Math.max(...impulse.normalImpulses));
    });
  }

  get hungCount(): number {
    return new Set(this.hangs.map((hang) => hang.piece)).size;
  }

  get isFull(): boolean {
    return this.hungCount === this.pieces.length;
  }

  /** From 0 for a bare tree to 1 for a finished one. */
  get fullness(): number {
    return this.hungCount / this.pieces.length;
  }

  isHung(piece: Piece): boolean {
    return this.hangs.some((hang) => hang.piece === piece);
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

  /**
   * Fits the room and the tree to what's on screen, from the middle to either side and from the
   * floor to the top. What's on the tree moves with the limb it's on.
   */
  fit(halfWidth: number, height: number) {
    const before = this.treeTop;
    this.halfWidth = halfWidth;
    this.height = height;
    this.walls.forEach((wall, i) => wall.setPosition({ x: i === 0 ? -halfWidth : halfWidth, y: 0 }));

    const rises = new Map<Limb | null, number>([[null, this.treeTop - before]]);
    for (const limb of this.limbs) {
      const { y, depth } = limbShape(limb.plan, height);
      rises.set(limb, y - limb.body.getPosition().y);
      limb.depth = depth;
      limb.body.setPosition({ x: 0, y });
      limb.joint.getLocalAnchorA().y = y;
    }
    for (const hang of this.hangs) if (!hang.limb) hang.joint.getLocalAnchorA().y = this.treeTop;
    for (const piece of this.pieces) {
      const hangs = this.hangs.filter((hang) => hang.piece === piece);
      piece.bodies.forEach((body, i) => {
        const away = (hang: Hang) => Math.abs(piece.bodies.indexOf(hang.body) - i);
        const nearest = hangs.length > 0 ? hangs.reduce((a, b) => (away(b) < away(a) ? b : a)) : null;
        const { x, y } = body.getPosition();
        if (nearest) body.setPosition({ x, y: y + rises.get(nearest.limb)! });
        else this.bringInside(body, piece);
      });
    }
  }

  private bringInside(body: Body, piece: Piece) {
    const most = this.halfWidth - piece.plan.radius;
    const { x, y } = body.getPosition();
    if (Math.abs(x) > most) body.setPosition({ x: Math.sign(x) * most, y });
  }

  step() {
    this.time += STEP;
    this.springLimbs();
    this.slideHooks();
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

  /** Picks up the nearest ornament to a point. `lift` is how far above the pointer it's carried. */
  grab(id: number, point: { x: number; y: number }, lift: number): boolean {
    this.release(id);
    let best: { piece: Piece; body: Body; distance: number } | null = null;
    for (const piece of this.pieces) {
      if ([...this.holds.values()].some((hold) => hold.piece === piece)) continue;
      for (const body of piece.bodies) {
        const distance = Vec2.distance(body.getPosition(), point) - piece.plan.radius;
        if (distance < 0.3 && (!best || distance < best.distance)) best = { piece, body, distance };
      }
    }
    if (!best) return false;

    const { piece, body } = best;
    const flight = this.flights.findIndex((f) => f.body === body);
    if (flight >= 0) this.flights.splice(flight, 1);
    this.falling.delete(body);
    const hang = this.hangs.find((h) => h.body === body);
    if (hang) this.unhook(hang);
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
    this.holds.set(id, { piece, body, joint, lift });
    this.move(id, point);
    return true;
  }

  move(id: number, point: { x: number; y: number }) {
    const hold = this.holds.get(id);
    if (!hold) return;
    const size = hold.piece.plan.radius;
    const most = this.halfWidth - size;
    hold.joint.setTarget({
      x: Math.min(Math.max(point.x, -most), most),
      y: Math.max(point.y + hold.lift, size * 2.3),
    });
    hold.body.setAwake(true);
  }

  /** Lets go of what's held: onto the tree if it's over it, otherwise it drops. */
  release(id: number) {
    const hold = this.holds.get(id);
    if (!hold) return;
    const spot = this.spotFor(hold);
    this.holds.delete(id);
    this.world.destroyJoint(hold.joint);
    if (spot) this.placed(this.attach(hold.piece, hold.body, spot));
    else this.fall(hold.body, hold.piece);
  }

  /** Where each held ornament would hang if it were let go now. */
  spots(): Spot[] {
    return [...this.holds.values()].flatMap((hold) => this.spotFor(hold) ?? []);
  }

  /** Hangs an ornament part of the way along a limb, from 0 at the trunk to 1 at the tip. */
  hang(piece: Piece, limb: Limb, fraction: number) {
    const local = { x: limb.plan.dir * limb.plan.length * fraction, y: 0 };
    this.gather(piece, limb.body.getWorldPoint(local));
    this.placed(this.attach(piece, piece.bodies[0]!, { limb, point: limb.body.getWorldPoint(local) }));
  }

  /** Puts an ornament on the very top. */
  top(piece: Piece) {
    this.placed(this.attach(piece, piece.bodies[0]!, { limb: null, point: new Vec2(0, this.treeTop) }));
  }

  private gather(piece: Piece, point: Vec2) {
    piece.bodies.forEach((body, i) => {
      body.setPosition({ x: point.x, y: point.y - (i % 2) * 0.2 });
      body.setLinearVelocity({ x: 0, y: 0 });
    });
  }

  private spotFor(hold: Hold): Spot | null {
    const hook = hold.joint.getTarget();
    if (hold.piece.plan.kind === "star") {
      const top = new Vec2(0, this.treeTop);
      const seated = new Vec2(0, this.treeTop + hold.piece.plan.radius * 1.9);
      if (Vec2.distance(seated, hook) < STAR_REACH) return { limb: null, point: top };
    }
    if (overCrate(hook, 0.1)) return null;
    let best: Limb | null = null;
    let nearest = Infinity;
    for (const limb of this.limbs) {
      const { depth } = limb;
      const { dir, length } = limb.plan;
      const local = limb.body.getLocalPoint(hook);
      const fraction = (local.x * dir) / length;
      if (fraction < 0 || fraction > 1) continue;
      const below = -local.y;
      if (below < -0.2 || below > depth * (1.2 - fraction * 0.8)) continue;
      if (Math.abs(below) < nearest) {
        nearest = Math.abs(below);
        best = limb;
      }
    }
    return best && { limb: best, point: Vec2.clone(hook) };
  }

  private attach(piece: Piece, body: Body, spot: Spot): Hang {
    this.falling.delete(body);
    this.setMode(body, piece, "hung");
    const { limb, point } = spot;
    let along = 0;
    let joint: RevoluteJoint;
    if (limb) {
      body.setPosition(Vec2.sub(point, body.getWorldVector(piece.hook)));
      along = limb.body.getLocalPoint(point).x * limb.plan.dir;
      joint = this.world.createJoint(new RevoluteJoint({}, limb.body, body, point))!;
      const nudge = -limb.plan.dir * (along / limb.plan.length) * Math.min(piece.plan.mass, 0.5) * 0.9;
      limb.body.setAngularVelocity(limb.body.getAngularVelocity() + nudge);
    } else {
      body.setAngle(0);
      body.setPosition({ x: 0, y: this.treeTop + piece.plan.radius * 0.75 });
      joint = this.world.createJoint(
        new RevoluteJoint({ enableLimit: true, lowerAngle: -0.03, upperAngle: 0.03 }, this.ground, body, point),
      )!;
    }
    body.setLinearVelocity({ x: 0, y: 0 });
    body.setAngularVelocity(limb ? (this.random() - 0.5) * 1.5 : 0);
    const hang = { piece, body, limb, along, sliding: 0, joint };
    this.hangs.push(hang);
    this.emit({ type: "hang", kind: piece.plan.kind, size: piece.plan.radius });
    return hang;
  }

  private unhook(hang: Hang) {
    this.world.destroyJoint(hang.joint);
    this.hangs.splice(this.hangs.indexOf(hang), 1);
    this.setMode(hang.body, hang.piece, "loose");
  }

  /** Lets an ornament fall, bouncing off some of the limbs on the way down. */
  private fall(body: Body, piece: Piece) {
    this.bringInside(body, piece);
    this.setMode(body, piece, "falling");
    this.falling.set(body, { since: this.time, passed: new Set(), clinked: new Set() });
  }

  private setMode(body: Body, piece: Piece, mode: "loose" | "falling" | "held" | "hung" | "flying") {
    const bulb = piece.plan.kind === "lights";
    const touches = { loose: bulb ? FLOOR : FLOOR | PIECE, falling: bulb ? FLOOR : FLOOR | PIECE | LIMB };
    for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
      fixture.setFilterData({
        groupIndex: 0,
        categoryBits: bulb ? BULB : PIECE,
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
    const soft = hang.limb !== null && hang.along / hang.limb.plan.length > SOFT_FROM;
    if (this.isFull) return;
    if (soft) {
      this.emit({ type: "bob", size: hang.limb!.plan.length });
      this.kick(hang.limb!, 0.5);
      this.after(0.7 + this.random() * 0.5, () => this.softProblem(hang));
      return;
    }
    this.patience -= 1;
    if (this.patience > 0) return;
    this.patience = this.nextPatience();
    this.after(0.5 + this.random() * 1.4, () => this.surprise(hang));
  }

  private softProblem(hang: Hang) {
    if (this.isFull || !this.hangs.includes(hang)) return;
    const choice = this.random();
    if (choice < 0.35) this.slideOff(hang);
    else if (choice < 0.7) this.hop(hang);
    else if (!this.dropOne(hang)) this.slideOff(hang);
  }

  private surprise(cause: Hang) {
    if (this.isFull) return;
    const choice = this.random();
    if (choice < 0.6) {
      this.dropOne(cause);
    } else if (choice < 0.85) {
      const other = this.pick(this.others(cause).filter((hang) => hang.limb && hang.piece.plan.kind !== "lights"));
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
    if (!target || hang.piece.plan.kind === "lights") return this.slideOff(hang);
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
  private shiver() {
    this.emit({ type: "shiver" });
    this.limbs.forEach((limb, i) => this.after(i * 0.03, () => this.kick(limb, 0.4)));
  }

  /** A finished tree is left to be admired, then one ornament lets go. */
  private admire() {
    if (!this.isFull) {
      this.finishedAt = null;
      return;
    }
    if (this.finishedAt !== null) return;
    const finished = this.time;
    this.finishedAt = finished;
    this.after(1.2, () => {
      if (this.finishedAt === finished) this.emit({ type: "full" });
    });
    this.after(ADMIRE_SECONDS, () => {
      if (this.finishedAt !== finished) return;
      const only = this.hangs.filter((hang) => this.hangs.filter((h) => h.piece === hang.piece).length === 1);
      const hang = this.pick(only) ?? this.hangs[0]!;
      for (const same of this.hangs.filter((h) => h.piece === hang.piece && h !== hang)) this.unhook(same);
      this.letGo(hang);
    });
  }

  private others(cause?: Hang): Hang[] {
    return this.hangs.filter((hang) => hang.piece !== cause?.piece && hang.sliding === 0);
  }

  /** A place on a firm part of another limb, clear of the other ornaments. */
  private freeSpot(hang: Hang): { limb: Limb; local: Vec2 } | null {
    for (let i = 0; i < 20; i++) {
      const limb = this.pick(this.limbs.filter((l) => l !== hang.limb))!;
      const local = new Vec2(limb.plan.dir * limb.plan.length * (0.2 + this.random() * 0.5), 0);
      const point = limb.body.getWorldPoint(local);
      const clear = this.hangs.every((other) => Vec2.distance(other.joint.getAnchorB(), point) > 0.6);
      if (clear && !overCrate(point, 0.6)) return { limb, local };
    }
    return null;
  }

  private kick(limb: Limb, strength: number) {
    limb.body.setAngularVelocity(limb.body.getAngularVelocity() - limb.plan.dir * strength);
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
      const stiffness = 65 * plan.length;
      const bend = body.getAngle() + plan.dir * REST_DROOP;
      const damping = 0.35 * Math.sqrt(stiffness * inertia);
      body.applyTorque(-stiffness * bend - damping * body.getAngularVelocity());
    }
  }

  private slideHooks() {
    for (const hang of [...this.hangs]) {
      if (!hang.limb || hang.sliding === 0) continue;
      hang.sliding += 0.9 * STEP;
      hang.along += hang.sliding * STEP;
      const edge = this.halfWidth - hang.piece.plan.radius;
      if (hang.along >= hang.limb.plan.length || Math.abs(hang.joint.getAnchorB().x) >= edge) {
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
      this.attach(piece, body, { limb, point: limb.body.getWorldPoint(local) });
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
    for (const fixture of [contact.getFixtureA(), contact.getFixtureB()]) {
      const body = fixture.getBody();
      const piece = this.pieceOf.get(body);
      if (!piece) continue;
      const strength = impulse / body.getMass();
      if (strength < 0.9 || (this.quietUntil.get(piece) ?? 0) > this.time) continue;
      this.quietUntil.set(piece, this.time + 0.09);
      const { kind, radius } = piece.plan;
      this.emit({ type: "hit", kind, size: radius, strength: Math.min(strength / 9, 1) });
    }
  }

  private emit(event: SimEvent) {
    this.events.push(event);
  }

  // Making things

  private makeWall(side: number): Body {
    const wall = this.world.createBody({ position: { x: side * this.halfWidth, y: 0 } });
    wall.createFixture(new Box(1, 20, { x: side, y: 18 }), { friction: 0.2, filterCategoryBits: FLOOR });
    return wall;
  }

  private makeCrates() {
    for (const x of CRATE.xs) {
      for (const side of [-1, 1]) {
        const center = { x: x + side * (CRATE.width / 2), y: CRATE.height / 2 };
        this.ground.createFixture(new Box(CRATE.wall / 2, CRATE.height / 2, center), {
          friction: 0.3,
          filterCategoryBits: FLOOR,
        });
      }
    }
  }

  private makeLimb(plan: LimbPlan): Limb {
    const { dir, length } = plan;
    const { y, depth } = limbShape(plan, this.height);
    const root = { x: 0, y };
    const angle = -dir * REST_DROOP;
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
      const crate = CRATE.xs[i % CRATE.xs.length]!;
      const place = Math.floor(i / CRATE.xs.length);
      const x = crate + ((place % 4) - 1.5) * 0.48;
      const y = 0.3 + Math.floor(place / 4) * 0.55;
      const piece = plan.kind === "lights" ? this.makeLights(plan, x, y) : this.makeSolid(plan, x, y);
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
    const shape =
      plan.kind === "bell"
        ? new Polygon([
            { x: -r, y: -r },
            { x: r, y: -r },
            { x: r * 0.55, y: r * 0.6 },
            { x: 0, y: r },
            { x: -r * 0.55, y: r * 0.6 },
          ])
        : plan.kind === "star"
          ? new Polygon(
              Array.from({ length: 5 }, (_, i) => {
                const angle = Math.PI / 2 + (i * Math.PI * 2) / 5;
                return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
              }),
            )
          : new Circle(r);
    body.createFixture(shape, { density: 1, friction: 0.35, restitution: plan.kind === "bauble" ? 0.5 : 0.3 });
    body.getFixtureList()!.setDensity(plan.mass / body.getMass());
    body.resetMassData();
    return { plan, bodies: [body], hook: new Vec2(0, r + 0.07) };
  }

  private makeLights(plan: PiecePlan, x: number, y: number): Piece {
    const bodies = Array.from({ length: BULBS }, (_, i) => {
      const position = { x: x + (i % 2 ? 0.1 : -0.1), y: y + i * 0.1 };
      const body = this.world.createBody({ type: "dynamic", position, linearDamping: 0.5 });
      body.createFixture(new Circle(plan.radius), {
        density: plan.mass / BULBS / (Math.PI * plan.radius ** 2),
        friction: 0.6,
        restitution: 0.2,
      });
      return body;
    });
    for (let i = 1; i < BULBS; i++) {
      const [a, b] = [bodies[i - 1]!, bodies[i]!];
      const joint = new DistanceJoint({}, a, b, a.getPosition(), b.getPosition());
      joint.setLength(BULB_GAP);
      this.world.createJoint(joint);
    }
    return { plan, bodies, hook: new Vec2(0, 0) };
  }
}
