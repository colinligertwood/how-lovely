import { Application, Container, FillGradient, Graphics } from "pixi.js";
import type { Body } from "planck";
import {
  BELOW_FLOOR,
  CRATE,
  LEAST_HEIGHT,
  SOFT_FROM,
  VIEW_WIDTH,
  type PiecePlan,
} from "./layout";
import type { Limb, Sim } from "./sim";

/** Curves are drawn this many times larger and scaled down, which keeps them smooth. */
const FINE = 100;

const WOOD = 0xb08a5e;
const WOOD_SHADE = 0x8f6d47;
const TRUNK = 0x5b4636;
const WIRE = 0x2e3b2e;
const DARK_GREEN = 0x34533f;
const LIGHT_GREEN = 0x5a8262;
const SOFT_GREEN = 0x9dbb8c;

/** Draws the simulation with plain shapes. The scene is in metres, scaled to fit the screen. */
export class View {
  private readonly scene = new Container();
  private readonly glow = lamplight();
  private readonly trunk = new Graphics();
  private readonly foliage: { limb: Limb; color: number; shape: Graphics }[];
  private readonly wire = new Graphics();
  private readonly marker = new Graphics({ scale: 1 / FINE });
  private readonly followers: { body: Body; shape: Container }[] = [];
  private scale = 1;
  private warmth = 0;

  constructor(
    private readonly app: Application,
    private readonly sim: Sim,
  ) {
    app.stage.addChild(this.scene);
    this.scene.addChild(this.glow, this.trunk);
    this.foliage = sim.limbs.map((limb, i) => ({
      limb,
      color: mix(DARK_GREEN, LIGHT_GREEN, i / (sim.limbs.length - 1)),
      shape: new Graphics(),
    }));
    for (const { limb, shape } of this.foliage) this.follow(limb.body, shape);
    this.scene.addChild(...CRATE.xs.map(crateBack), this.wire);
    for (const { plan, bodies } of sim.pieces) for (const body of bodies) this.follow(body, ornament(plan));
    this.scene.addChild(...CRATE.xs.map(crateFront), this.marker);
    this.resize();
  }

  /** Fits the scene to the screen. */
  resize() {
    const { width, height } = this.app.screen;
    this.scale = Math.min(width / VIEW_WIDTH, height / (LEAST_HEIGHT + BELOW_FLOOR));
    const halfWidth = width / this.scale / 2;
    const top = height / this.scale - BELOW_FLOOR;
    this.sim.fit(halfWidth, top);
    this.trunk
      .clear()
      .poly([-0.24, -BELOW_FLOOR, 0.24, -BELOW_FLOOR, 0.05, this.sim.treeTop, -0.05, this.sim.treeTop])
      .fill(TRUNK);
    for (const { limb, color, shape } of this.foliage) drawFoliage(shape.clear(), limb, color);
    this.glow.position.set(0, top / 2);
    this.glow.scale.set((Math.max(top, VIEW_WIDTH) * 0.8) / FINE);
    this.scene.scale.set(this.scale, -this.scale);
    this.scene.position.set(width / 2, height - BELOW_FLOOR * this.scale);
  }

  toWorld(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.app.screen;
    return { x: (x - width / 2) / this.scale, y: (height - y) / this.scale - BELOW_FLOOR };
  }

  draw(seconds: number) {
    this.warmth += (this.sim.fullness - this.warmth) * Math.min(seconds * 0.8, 1);
    this.glow.alpha = this.warmth;

    for (const { body, shape } of this.followers) {
      const { x, y } = body.getPosition();
      shape.position.set(x, y);
      shape.rotation = body.getAngle();
    }

    this.wire.clear();
    for (const { plan, bodies } of this.sim.pieces) {
      if (plan.kind !== "lights") continue;
      bodies.forEach((body, i) => {
        const { x, y } = body.getPosition();
        if (i === 0) this.wire.moveTo(x, y);
        else this.wire.lineTo(x, y);
      });
      this.wire.stroke({ width: 0.025, color: WIRE });
    }

    this.marker.clear();
    for (const { point } of this.sim.spots()) {
      this.marker.circle(point.x * FINE, point.y * FINE, 8).stroke({ width: 3, color: 0xffffff, alpha: 0.7 });
    }
  }

  private follow(body: Body, shape: Container) {
    this.scene.addChild(shape);
    this.followers.push({ body, shape });
  }
}

function mix(from: number, to: number, amount: number): number {
  const channel = (shift: number) => {
    const [a, b] = [(from >> shift) & 255, (to >> shift) & 255];
    return Math.round(a + (b - a) * amount) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

/** A warm light on the wall behind the tree. */
function lamplight(): Graphics {
  const gradient = new FillGradient({
    type: "radial",
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    colorStops: [
      { offset: 0, color: "rgba(255, 198, 118, 0.6)" },
      { offset: 0.5, color: "rgba(255, 198, 118, 0.28)" },
      { offset: 1, color: "rgba(255, 198, 118, 0)" },
    ],
  });
  return new Graphics().circle(0, 0, FINE).fill(gradient);
}

/** A limb's needles: a jagged lower edge, and a paler tip where the limb is soft. */
function drawFoliage(shape: Graphics, limb: Limb, color: number) {
  shape
    .poly(needles(limb, -0.02, SOFT_FROM))
    .fill(color)
    .poly(needles(limb, SOFT_FROM, 1.03))
    .fill(mix(color, SOFT_GREEN, 0.6));
}

/** The outline of the needles between two fractions of a limb's length. */
function needles({ plan: { dir, length }, depth }: Limb, from: number, to: number): number[] {
  const top = (at: number) => 0.24 * (1 - at * 0.7);
  const bottom = (at: number) => -depth * (1.05 - at * 0.8);
  const teeth = Math.max(1, Math.round((to - from) * length * 2.6));
  const points = [dir * length * from, top(from), dir * length * to, top(to)];
  for (let i = teeth; i > 0; i--) {
    const outer = from + ((to - from) * i) / teeth;
    const inner = from + ((to - from) * (i - 0.45)) / teeth;
    points.push(dir * length * outer, bottom(outer), dir * length * inner, bottom(inner) * 0.72);
  }
  points.push(dir * length * from, bottom(from));
  return points;
}

function ornament({ kind, radius, color }: PiecePlan): Graphics {
  const shape = new Graphics({ scale: 1 / FINE });
  const r = radius * FINE;
  switch (kind) {
    case "bauble":
      return shape
        .rect(-5, r - 2, 10, 9)
        .fill(0xd8c07a)
        .circle(0, 0, r)
        .fill(color)
        .circle(-r * 0.35, r * 0.35, r * 0.22)
        .fill({ color: 0xffffff, alpha: 0.55 });
    case "bell":
      return shape
        .circle(0, -r, r * 0.24)
        .fill(0x7a5a1c)
        .circle(0, r, 7)
        .fill(color)
        .poly([-r * 1.1, -r, r * 1.1, -r, r * 0.6, r * 0.5, 0, r, -r * 0.6, r * 0.5])
        .fill(color);
    case "lights":
      return shape
        .circle(0, 0, r * 1.9)
        .fill({ color, alpha: 0.2 })
        .circle(0, 0, r)
        .fill(color);
    case "star":
      return shape.star(0, 0, 5, r * 1.15, r * 0.52, Math.PI).fill(color);
  }
}

function crateBack(x: number): Graphics {
  return new Graphics().rect(x - CRATE.width / 2, 0, CRATE.width, CRATE.height).fill(0x5f482f);
}

function crateFront(x: number): Graphics {
  const { width, height, wall } = CRATE;
  const left = x - width / 2;
  return new Graphics()
    .rect(left - wall / 2, -BELOW_FLOOR, width + wall, 0.3 + BELOW_FLOOR)
    .fill(WOOD)
    .rect(left - wall / 2, 0, wall, height)
    .rect(left + width - wall / 2, 0, wall, height)
    .fill(WOOD_SHADE);
}
