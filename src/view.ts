import { Container, Graphics, Sprite, Texture, TilingSprite, type Application } from "pixi.js";
import type { Body } from "planck";
import { daylight, inTheSky, type Rgb } from "./daylight";
import { Fire } from "./fire";
import {
  paintCover,
  paintCrateBack,
  paintCrateFront,
  paintDayMark,
  paintHand,
  paintInterior,
  paintLanternLight,
  paintLever,
  paintVignette,
  paintWeave,
  type Screen,
} from "./interior";
import { BELOW_FLOOR, FIRE, LEAST_HEIGHT, SWITCH, TRUNK_ACROSS, VIEW_WIDTH, clockPlace, isTall, lanternPlace, windowPlace } from "./layout";
import { Glows, Lighting, type Glow } from "./lighting";
import { along, type Bulb, type Lights } from "./lights";
import { BULB_DROP, paintBulb, paintOrnament } from "./ornaments";
import { Snowfall, cottagePlace, paintCottageLight, paintHighSky, paintHills, paintMoon, paintSky, paintStars, paintSun } from "./outside";
import { softCircle } from "./paint";
import type { Present } from "./presents";
import type { Room } from "./room";
import type { Limb, Piece, Sim } from "./sim";
import { backBoughs, hang, paintBough, paintFront, paintTrunk } from "./tree";
import { paintPresent } from "./wrapping";

const WIRE = 0x16301f;
const FIRELIGHT = 0xff9a3c;
const LAMPLIGHT = 0xffd9a0;
/** What the lantern adds to the light on everything. */
const LAMP: Rgb = [0.56, 0.47, 0.33];
/** The picture is painted again once the screen has kept its size for this long, in milliseconds. */
const REPAINT_AFTER = 200;

interface PaintedPiece {
  piece: Piece;
  body: Body;
  shape: Container;
  light: Sprite | null;
  shadow: Sprite;
}

/**
 * Draws the simulation. Everything is painted once for the size of the screen, in even daylight,
 * and then only moved, with the light of the moment laid over it. The scene is in metres, scaled
 * to fit the screen.
 */
export class View {
  private readonly scene = new Container();
  /** From the back of the picture to the front. */
  private readonly layers = {
    sky: new Container(),
    highSky: new Container(),
    stars: new Container(),
    sun: new Container(),
    moon: new Container(),
    hills: new Container(),
    cottage: new Container(),
    snow: new Container(),
    interior: new Container(),
    lantern: new Container(),
    lever: new Container(),
    sunMark: new Container(),
    moonMark: new Container(),
    hourHand: new Container(),
    minuteHand: new Container(),
    fire: new Container(),
    trunk: new Container(),
    boughs: new Container(),
    limbs: new Container(),
    front: new Container(),
    wires: new Container(),
    bulbs: new Container(),
    crateBack: new Container(),
    presents: new Container(),
    shadows: new Container(),
    threads: new Container(),
    ornaments: new Container(),
    crateFront: new Container(),
    held: new Container(),
  };
  private readonly wires = new Graphics();
  private readonly threads = new Graphics();
  private readonly marker = new Graphics();
  private readonly vignette = new Container();
  /** What's drawn over the scene once it's lit. */
  private readonly front = new Container();
  private readonly halos: Glows;
  private readonly lighting: Lighting;
  private readonly weave: TilingSprite;
  private foliage: { limb: Limb; shape: Container }[] = [];
  private pieces: PaintedPiece[] = [];
  private boxes: { present: Present; shape: Container }[] = [];
  private lamps: { string: Lights["strings"][number]; bulb: Bulb; shape: Container; lit: Sprite; out: Sprite }[] = [];
  private fire!: Fire;
  private snowfall!: Snowfall;
  private screen: Screen = { left: -1, right: 1, top: 1 };
  private scale = 1;
  private time = 0;
  /** How brightly the fire burns, from 0 to 1. */
  private burning = 0.5;
  private resizedAt = -Infinity;
  private repaint: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly app: Application,
    private readonly sim: Sim,
    private readonly lights: Lights,
    private readonly room: Room,
  ) {
    this.lighting = new Lighting(app.renderer);
    this.weave = new TilingSprite({ texture: Texture.from(paintWeave()) });
    this.weave.blendMode = "multiply";
    this.weave.tileScale.set(1 / app.renderer.resolution);
    this.scene.addChild(...Object.values(this.layers));
    this.front.addChild(this.vignette);
    this.halos = new Glows(this.front);
    app.stage.addChild(this.scene, this.lighting.shade, this.front, this.weave, this.marker);
    this.resize();
  }

  /** Fits the scene to the screen. While the screen is being resized, the picture is only painted once it stops. */
  resize() {
    const { width, height } = this.app.screen;
    this.scale = Math.min(width / VIEW_WIDTH, height / (LEAST_HEIGHT + BELOW_FLOOR));
    const across = width / this.scale;
    this.screen = { left: -across * TRUNK_ACROSS, right: across * (1 - TRUNK_ACROSS), top: height / this.scale - BELOW_FLOOR };
    this.sim.fit(this.screen.left, this.screen.right, this.screen.top);
    this.lights.fit(this.screen.top);
    this.room.fit(this.screen.top);
    const [x, y] = [width * TRUNK_ACROSS, height - BELOW_FLOOR * this.scale];
    for (const layer of [this.scene, this.front, this.marker]) {
      layer.scale.set(this.scale, -this.scale);
      layer.position.set(x, y);
    }
    this.weave.setSize(width, height);
    this.lighting.fit(width, height, this.scale, x, y);

    const now = performance.now();
    clearTimeout(this.repaint);
    if (now - this.resizedAt > REPAINT_AFTER * 2) this.paint();
    else this.repaint = setTimeout(() => this.paint(), REPAINT_AFTER);
    this.resizedAt = now;
    this.draw(0);
  }

  toWorld(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.app.screen;
    return { x: (x - width * TRUNK_ACROSS) / this.scale, y: (height - y) / this.scale - BELOW_FLOOR };
  }

  draw(seconds: number) {
    this.time += seconds;
    const t = this.time;
    const target = 0.5 + 0.22 * Math.sin(t * 2.1) + 0.16 * Math.sin(t * 5.3 + 1) + 0.12 * Math.sin(t * 9.7 + 2);
    this.burning += (target - this.burning) * Math.min(seconds * 7, 1);
    this.fire.draw(t, this.burning);
    this.snowfall.draw(t);
    for (const { limb, shape } of this.foliage) follow(shape, limb.body);
    this.movePieces();
    this.moveLights();
    this.tellTime();
    this.light();
    this.marker.clear();
    for (const { point } of this.sim.spots()) {
      this.marker.poly(ring(point.x, point.y, 0.09)).stroke({ width: 0.022, color: 0xffeec2, alpha: 0.85 });
    }
  }

  /** Paints everything again for the size of the screen. */
  private paint() {
    const { layers, screen } = this;
    const { top } = screen;
    const sharpness = this.scale * this.app.renderer.resolution;
    this.wipe();

    layers.sky.addChild(paintSky(top, sharpness));
    layers.highSky.addChild(paintHighSky(top, sharpness));
    layers.stars.addChild(paintStars(top, sharpness));
    layers.sun.addChild(paintSun(sharpness));
    layers.moon.addChild(paintMoon(sharpness));
    layers.hills.addChild(paintHills(top, sharpness));
    layers.cottage.addChild(paintCottageLight(top, sharpness));
    this.snowfall = new Snowfall(top, sharpness);
    layers.snow.addChild(this.snowfall.shape);

    layers.interior.addChild(paintInterior(screen, sharpness));
    layers.lantern.addChild(paintLanternLight(top, sharpness));
    layers.lever.addChild(paintLever(sharpness));
    layers.lever.position.set(SWITCH.x, SWITCH.y);
    const { x, y, face } = clockPlace(top);
    layers.sunMark.addChild(paintDayMark("sun", face * 0.15, sharpness));
    layers.moonMark.addChild(paintDayMark("moon", face * 0.15, sharpness));
    for (const mark of [layers.sunMark, layers.moonMark]) mark.position.set(x, y - face * 0.38);
    layers.hourHand.addChild(paintHand(face * 0.5, face * 0.045, sharpness));
    layers.minuteHand.addChild(paintHand(face * 0.78, face * 0.032, sharpness));
    for (const hand of [layers.hourHand, layers.minuteHand]) hand.position.set(x, y);
    this.fire = new Fire(sharpness);
    layers.fire.addChild(this.fire.shape);
    this.vignette.addChild(paintVignette(screen));

    this.paintTree(sharpness);
    this.hangBulbs(sharpness);
    layers.wires.addChild(this.wires);
    layers.threads.addChild(this.threads);
    layers.crateBack.addChild(paintCrateBack(sharpness));
    layers.crateFront.addChild(paintCrateFront(sharpness));
    this.boxes = this.sim.presents.all.map((present, i) => {
      const shape = layers.presents.addChild(new Container());
      shape.addChild(paintPresent(present.plan, i, sharpness));
      return { present, shape };
    });
    this.paintPieces(sharpness);
  }

  /** Throws away what was painted for another size. */
  private wipe() {
    this.wires.removeFromParent();
    this.threads.removeFromParent();
    const textures = new Set<Texture>();
    const collect = (parent: Container) => {
      for (const child of parent.children) {
        if (child instanceof Sprite) textures.add(child.texture);
        collect(child);
      }
    };
    for (const layer of [...Object.values(this.layers), this.vignette]) {
      collect(layer);
      for (const child of layer.removeChildren()) child.destroy({ children: true });
    }
    for (const texture of textures) texture.destroy(true);
  }

  private paintTree(sharpness: number) {
    const { layers, sim } = this;
    const { top } = this.screen;
    layers.trunk.addChild(paintTrunk(sim.treeTop, sharpness), paintCover(sharpness));
    backBoughs(sim.limbs, top).forEach((bough, i) => {
      const shape = layers.boughs.addChild(new Container());
      const sprite = shape.addChild(paintBough(bough, sharpness, i + 200));
      sprite.tint = isTall(top) ? 0x9aa69c : 0x87968c;
      shape.position.set(bough.x, bough.y);
      shape.rotation = bough.slope;
    });
    this.foliage = sim.limbs.map((limb, i) => {
      const shape = layers.limbs.addChild(new Container());
      const { dir, length, up } = limb.plan;
      shape.addChild(paintBough({ dir, length, drop: hang(limb), light: 0.35 + up * 0.5 }, sharpness, i + 100));
      return { limb, shape };
    });
    layers.front.addChild(paintFront(sim.treeTop, sharpness));
  }

  private hangBulbs(sharpness: number) {
    const glass = new Map<number, { lit: Sprite; out: Sprite }>();
    const painted = (color: number) => {
      const found = glass.get(color) ?? { lit: paintBulb(color, true, sharpness), out: paintBulb(color, false, sharpness) };
      glass.set(color, found);
      return found;
    };
    this.lamps = this.lights.strings.flatMap((string) =>
      string.bulbs.map((bulb) => {
        const shape = this.layers.bulbs.addChild(new Container());
        const { lit, out } = painted(bulb.color);
        const [on, off] = [copy(lit), copy(out)];
        shape.addChild(on, off);
        shape.rotation = bulb.angle;
        return { string, bulb, shape, lit: on, out: off };
      }),
    );
  }

  private paintPieces(sharpness: number) {
    const { texture } = softCircle(48, 0x0c0a12);
    const seen = new Map<string, number>();
    this.pieces = this.sim.pieces.flatMap((piece) => {
      const { plan } = piece;
      const index = seen.get(plan.kind) ?? 0;
      seen.set(plan.kind, index + 1);
      return piece.bodies.map((body, i) => {
        const { shape, light } = paintOrnament(plan, plan.kind === "garland" ? i : index, sharpness);
        this.layers.ornaments.addChild(shape);
        const shadow = this.layers.shadows.addChild(new Sprite(texture));
        shadow.anchor.set(0.5);
        shadow.scale.set((plan.radius * 3.2) / texture.width);
        return { piece, body, shape, light, shadow };
      });
    });
  }

  private movePieces() {
    const { ornaments, held, presents } = this.layers;
    for (const { piece, body, shape, light, shadow } of this.pieces) {
      follow(shape, body);
      shape.scale.x = piece.turn === 0 ? 1 : Math.cos(piece.turn);
      if (light) counterTurn(light, -shape.rotation);
      const isHeld = this.sim.isHeld(piece);
      const layer = isHeld ? held : ornaments;
      if (shape.parent !== layer) layer.addChild(shape);
      shadow.position.set(shape.x + piece.plan.radius * 0.3, shape.y - piece.plan.radius * 0.4);
      shadow.alpha = isHeld ? 0 : 0.75;
    }
    for (const { present, shape } of this.boxes) {
      follow(shape, present.body);
      shape.rotation += present.tremble * 0.05 * Math.sin(this.time * 45);
      const layer = this.sim.presents.isHeld(present) ? held : presents;
      if (shape.parent !== layer) layer.addChild(shape);
    }
    // The string of each garland.
    this.threads.clear();
    for (const { plan, bodies } of this.sim.pieces) {
      if (plan.kind !== "garland") continue;
      this.threads.poly(bodies.map((body) => body.getPosition()), false).stroke({ width: 0.018, color: 0xdfcfa8 });
    }
  }

  private moveLights() {
    this.wires.clear();
    for (const string of this.lights.strings) {
      const points = Array.from({ length: 17 }, (_, i) => along(string, i / 16));
      this.wires.poly(points, false).stroke({ width: 0.02, color: WIRE });
    }
    for (const { string, bulb, shape, lit, out } of this.lamps) {
      const { x, y } = along(string, bulb.along);
      shape.position.set(x, y);
      lit.visible = bulb.lit;
      out.visible = !bulb.lit;
    }
  }

  /** Turns the clock's hands, and moves the sun or the moon across the window. */
  private tellTime() {
    const { hours, lampOn, lamp } = this.room;
    const { sun, moon, sunMark, moonMark, hourHand, minuteHand, lever, lantern } = this.layers;
    hourHand.rotation = (-hours * Math.PI) / 6;
    minuteHand.rotation = -hours * Math.PI * 2;
    const { body, across } = inTheSky(hours);
    sun.visible = sunMark.visible = body === "sun";
    moon.visible = moonMark.visible = body === "moon";
    const { left, right, bottom, top } = windowPlace(this.screen.top);
    const x = left + (right - left) * across;
    const y = bottom + (top - bottom) * (0.32 + 0.44 * Math.sin(across * Math.PI));
    for (const orb of [sun, moon]) orb.position.set(x, y);
    lever.scale.y = lampOn ? 1 : -1;
    lantern.alpha = lamp;
  }

  /** Lights the room, from the window, the lantern, the fire, and the tree. */
  private light() {
    const { layers } = this;
    const now = daylight(this.room.hours);
    const { lamp } = this.room;
    const base = now.room.map((value, i) => Math.min(value + LAMP[i]! * lamp, 1)) as Rgb;
    // The scene is multiplied by the light in the room, which what's outside isn't in.
    const outside = (color: Rgb) => toHex(color.map((value, i) => value / base[i]!) as Rgb);
    layers.sky.tint = outside(now.sky);
    layers.highSky.tint = outside(now.high);
    layers.hills.tint = outside(now.snow);
    layers.snow.tint = outside(now.snow.map((value) => value * 0.7 + 0.3) as Rgb);
    layers.snow.alpha = 0.9 - 0.25 * now.dark;
    layers.stars.alpha = now.dark ** 3;

    const { dark } = now;
    layers.cottage.alpha = dark;
    const night = dark * (1 - 0.55 * lamp);
    const { top } = this.screen;
    const hearth = { x: FIRE.x, y: FIRE.bottom + 0.45 };
    const lantern = lanternPlace(top);
    const cottage = cottagePlace(top);
    const lit: Glow[] = [
      { ...hearth, reach: 6.6, color: FIRELIGHT, strength: (0.52 + 0.3 * this.burning) * (0.25 + 0.75 * dark ** 2) },
      { ...hearth, reach: 1.5, color: 0xff7a48, strength: 0.25 + 0.4 * dark ** 2 },
      { ...lantern, reach: 5.5, color: LAMPLIGHT, strength: 0.4 * lamp },
      { ...lantern, reach: 0.7, color: 0xffffff, strength: lamp },
      { ...SWITCH, reach: 0.35, color: 0xffc27a, strength: 0.5 * night },
      { x: cottage.x, y: cottage.y + 0.13, reach: 0.34, color: 0xffd9a0, strength: 0.8 * dark },
    ];
    const halos: Glow[] = [
      { ...hearth, reach: 3.2, color: FIRELIGHT, strength: (0.06 + 0.1 * this.burning) * (0.4 + 0.6 * night) },
      { ...lantern, reach: 1.3, color: LAMPLIGHT, strength: 0.4 * lamp },
    ];
    const isSun = layers.sun.visible;
    const { x, y } = layers.sun.position;
    lit.push({ x, y, reach: 0.36, color: 0xffffff, strength: dark });
    halos.push({ x, y, reach: 0.9, color: isSun ? 0xffd890 : 0xb8c8f0, strength: 0.22 });
    // The star shines while it's on the tree.
    for (const { piece, shape } of this.pieces) {
      if (piece.plan.kind !== "star" || !this.sim.isHung(piece)) continue;
      const place = { x: shape.x, y: shape.y };
      lit.push({ ...place, reach: 0.95, color: 0xffd58a, strength: 0.15 + 0.75 * dark });
      halos.push({ ...place, reach: 0.8, color: 0xffcf70, strength: 0.12 + 0.2 * night });
    }
    for (const { bulb, shape } of this.lamps) {
      if (!bulb.lit) continue;
      const bx = shape.x + Math.sin(bulb.angle) * BULB_DROP;
      const by = shape.y - Math.cos(bulb.angle) * BULB_DROP;
      lit.push(
        { x: bx, y: by, reach: 0.85, color: bulb.color, strength: 0.05 + 0.13 * dark ** 2 },
        { x: bx, y: by, reach: 0.15, color: 0xffffff, strength: 0.3 + 0.35 * dark },
      );
      halos.push({ x: bx, y: by, reach: 0.18 + 0.1 * night, color: bulb.color, strength: 0.12 + 0.2 * night });
    }
    this.lighting.draw(base, lit);
    this.halos.draw(halos);
  }
}

function toHex(color: Rgb): number {
  const [r, g, b] = color.map((value) => Math.round(Math.min(Math.max(value, 0), 1) * 255));
  return (r! << 16) | (g! << 8) | b!;
}

function follow(shape: Container, body: Body) {
  const { x, y } = body.getPosition();
  shape.position.set(x, y);
  shape.rotation = body.getAngle();
}

/** Turns a painted sprite about 0, 0, which is its middle. */
function counterTurn(sprite: Sprite, angle: number) {
  sprite.anchor.set(0.5);
  sprite.position.set(0, 0);
  sprite.rotation = angle;
}

function copy(sprite: Sprite): Sprite {
  const another = new Sprite(sprite.texture);
  another.position.copyFrom(sprite.position);
  another.scale.copyFrom(sprite.scale);
  return another;
}

const ring = (x: number, y: number, size: number) =>
  Array.from({ length: 32 }, (_, i) => ({ x: x + Math.cos((i * Math.PI) / 16) * size, y: y + Math.sin((i * Math.PI) / 16) * size }));
