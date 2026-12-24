import { AABB, Box, MouseJoint, Vec2, testOverlap, type Body, type World } from "planck";
import { PRESENTS, type PresentPlan } from "./layout";
import type { SimEvent } from "./sim";
import { FLOOR, PIECE, PRESENT, STEP } from "./world";

/** How fast a present has to be going, in metres a second, for turning it back to shake it. */
const SHAKE_SPEED = 1.1;
/** The speed of the hardest shake. */
const HARD_SHAKE = 7;
const QUARTER = Math.PI / 2;

export interface Present {
  plan: PresentPlan;
  body: Body;
  /** How much it's trembling by itself, from 1 down to 0. */
  tremble: number;
}

/** One direction a held present is moving in, and its top speed lately. */
interface Swing {
  sign: number;
  fastest: number;
}

interface Hold {
  present: Present;
  joint: MouseJoint;
  /** From the middle of the present to where it's held. */
  offset: Vec2;
  /** The angle it's kept at, with a flat side down. */
  upright: number;
  swings: [Swing, Swing];
}

/** The presents under the tree, which can be moved, stacked, and shaken, but never opened. */
export class Presents {
  readonly all: Present[];
  private readonly holds = new Map<number, Hold>();
  private left = -Infinity;
  private right = Infinity;

  constructor(
    private readonly world: World,
    private readonly ground: Body,
    private readonly emit: (event: SimEvent) => void,
  ) {
    this.all = PRESENTS.map((plan) => ({ plan, body: this.make(plan), tremble: 0 }));
  }

  /** Keeps the presents inside a room, from its left side to its right. */
  fit(left: number, right: number) {
    this.left = left;
    this.right = right;
    const fromTheFloor = [...this.all].sort((a, b) => a.body.getPosition().y - b.body.getPosition().y);
    for (const { body } of fromTheFloor) {
      const { x, y } = body.getPosition();
      const inside = this.inside(body, x, y);
      if (inside.x === x) continue;
      body.setPosition(inside);
      this.findSpace(body);
    }
  }

  /** Moves a present to the nearest place across the floor where it isn't inside another, or raises it if there's none. */
  private findSpace(body: Body) {
    const { x, y } = body.getPosition();
    for (let away = 0; away < 8; away += 0.05) {
      for (const side of [-1, 1]) {
        body.setPosition(this.inside(body, x + side * away, y));
        if (!this.overlapsAny(body)) return;
      }
    }
    body.setPosition({ x, y });
    this.lift(body);
  }

  /** The present at a point. */
  at(point: { x: number; y: number }): Present | null {
    const near = (present: Present) => {
      for (let fixture = present.body.getFixtureList(); fixture; fixture = fixture.getNext()) {
        if (fixture.testPoint(point)) return true;
      }
      // A thin one can be picked up from close by.
      if (present.plan.shape !== "stick") return false;
      const local = present.body.getLocalPoint(point);
      return Math.abs(local.x) < present.plan.width / 2 + 0.1 && Math.abs(local.y) < 0.16;
    };
    const held = [...this.holds.values()].map((hold) => hold.present);
    return this.all.find((present) => !held.includes(present) && near(present)) ?? null;
  }

  grab(id: number, present: Present, point: { x: number; y: number }) {
    const { body } = present;
    const angle = body.getAngle();
    this.touch(body, false);
    const joint = this.world.createJoint(
      new MouseJoint(
        { maxForce: 5000 * body.getMass(), frequencyHz: 8, dampingRatio: 1 },
        this.ground,
        body,
        body.getPosition(),
      ),
    )!;
    this.holds.set(id, {
      present,
      joint,
      offset: Vec2.sub(point, body.getPosition()),
      upright: Math.round(angle / QUARTER) * QUARTER,
      swings: [
        { sign: 0, fastest: 0 },
        { sign: 0, fastest: 0 },
      ],
    });
    this.move(id, point);
  }

  isHeld(present: Present): boolean {
    return [...this.holds.values()].some((hold) => hold.present === present);
  }

  move(id: number, point: { x: number; y: number }) {
    const hold = this.holds.get(id);
    if (!hold) return;
    const { body } = hold.present;
    hold.joint.setTarget(this.inside(body, point.x - hold.offset.x, point.y - hold.offset.y));
    body.setAwake(true);
  }

  /** Lets go of a present, on top of any that are in its way. */
  release(id: number) {
    const hold = this.holds.get(id);
    if (!hold) return;
    this.holds.delete(id);
    const { x, y } = hold.joint.getTarget();
    this.world.destroyJoint(hold.joint);
    const { body } = hold.present;
    body.setAngle(hold.upright);
    body.setAngularVelocity(0);
    body.setLinearVelocity({ x: 0, y: 0 });
    body.setPosition(this.inside(body, x, y));
    this.lift(body);
    this.touch(body, true);
  }

  /** A present stirs by itself. */
  stir(random: () => number) {
    const present = this.all[Math.floor(random() * this.all.length)]!;
    if (this.isHeld(present)) return;
    present.tremble = 1;
    this.emit({ type: "shake", inside: present.plan.inside, strength: 0.15 });
  }

  step() {
    for (const present of this.all) present.tremble = Math.max(0, present.tremble - STEP * 1.6);
    for (const hold of this.holds.values()) {
      const { body, plan } = hold.present;
      const velocity = body.getLinearVelocity();
      // It leans back as it's moved, like something carried by its ribbon.
      const lean = Math.min(Math.max(-velocity.x * 0.05, -0.3), 0.3);
      const inertia = body.getInertia();
      body.applyTorque(inertia * (900 * (hold.upright + lean - body.getAngle()) - 40 * body.getAngularVelocity()));
      this.feelShake(hold.swings[0], velocity.x, plan);
      this.feelShake(hold.swings[1], velocity.y, plan);
    }
  }

  private feelShake(swing: Swing, speed: number, plan: PresentPlan) {
    const sign = Math.sign(speed);
    if (sign !== 0 && sign !== swing.sign) {
      if (swing.fastest > SHAKE_SPEED) {
        this.emit({ type: "shake", inside: plan.inside, strength: Math.min(swing.fastest / HARD_SHAKE, 1) });
      }
      swing.sign = sign;
      swing.fastest = 0;
    }
    swing.fastest = Math.max(swing.fastest * (1 - STEP * 5), Math.abs(speed));
  }

  /** The nearest place to a point where all of a present is inside the room. */
  private inside(body: Body, x: number, y: number): Vec2 {
    const { x: middle, y: height } = body.getPosition();
    let [west, east, south] = [0, 0, 0];
    for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
      const bounds = new AABB();
      fixture.getShape().computeAABB(bounds, body.getTransform(), 0);
      const { lowerBound, upperBound } = bounds;
      west = Math.max(west, middle - lowerBound.x);
      east = Math.max(east, upperBound.x - middle);
      south = Math.max(south, height - lowerBound.y);
    }
    return new Vec2(Math.max(Math.min(x, this.right - east), this.left + west), Math.max(y, south));
  }

  /** Raises a present until it isn't inside another. */
  private lift(body: Body) {
    for (let i = 0; i < 200 && this.overlapsAny(body); i++) {
      const { x, y } = body.getPosition();
      body.setPosition({ x, y: y + 0.03 });
    }
  }

  /** Whether a present is inside another that isn't held. */
  private overlapsAny(body: Body): boolean {
    return this.all.some((other) => other.body !== body && !this.isHeld(other) && overlap(body, other.body));
  }

  /** Whether it touches anything. A held present passes in front of the others. */
  private touch(body: Body, touches: boolean) {
    for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
      fixture.setFilterData({
        groupIndex: 0,
        categoryBits: PRESENT,
        maskBits: touches ? FLOOR | PIECE | PRESENT : 0,
      });
    }
    body.setAwake(true);
  }

  private make({ shape, x, y, width, height, angle }: PresentPlan): Body {
    const body = this.world.createBody({
      type: "dynamic",
      position: { x, y },
      angle,
      linearDamping: 0.2,
      angularDamping: 1.5,
    });
    const surface = { density: 1, friction: 0.8, restitution: 0 };
    body.createFixture(new Box(width / 2, height / 2), surface);
    if (shape === "stick") {
      body.createFixture(new Box(0.17, height / 2, { x: width / 2 + 0.1, y: 0.06 }, -angle), surface);
    }
    this.touch(body, true);
    return body;
  }
}

function overlap(a: Body, b: Body): boolean {
  for (let fixture = a.getFixtureList(); fixture; fixture = fixture.getNext()) {
    for (let other = b.getFixtureList(); other; other = other.getNext()) {
      if (testOverlap(fixture.getShape(), 0, other.getShape(), 0, a.getTransform(), b.getTransform())) return true;
    }
  }
  return false;
}
