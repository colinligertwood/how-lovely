import { Container, Graphics, Sprite, Texture, TilingSprite, type Application } from "pixi.js";
import type { Body } from "planck";
import { Banner } from "./banner";
import type { Camera } from "./camera";
import type { Cat } from "./cat";
import { CatPicture } from "./cat-picture";
import { daylight, inTheSky, type Rgb } from "./daylight";
import { paintCandleFlame } from "./details";
import { Fire, paintLog } from "./fire";
import { Firelight, type Stone } from "./firebox";
import { DIAL, KNOB, onDial, paintDial, paintFurniture, paintKnob, paintLampLight, paintNeedle, paintRug } from "./furniture";
import {
  paintCover,
  paintDayMark,
  paintHand,
  paintInterior,
  paintDimmer,
  paintVignette,
  paintWeave,
  type Screen,
} from "./interior";
import { SnowGlobe } from "./globe";
import { MOST_OUT, type Hearth } from "./hearth";
import { SWEEP } from "./knob";
import { BELOW_FLOOR, CANDLES, CAT, DIMMER, FIRE, FLOOR_LAMP, GLOBE, RADIO, RUG, clockPlace, fitRoom, hasBookcase, windowPlace } from "./layout";
import { Glows, Lighting, type Glow } from "./lighting";
import { along, type Bulb, type Lights } from "./lights";
import { BULB_DROP, paintBulb, paintOrnament } from "./ornaments";
import { Snowfall, cottagePlace, paintCottageLight, paintHighSky, paintHills, paintMoon, paintSky, paintStars, paintSun } from "./outside";
import { softCircle } from "./paint";
import type { Present } from "./presents";
import { type Radio, STATIONS } from "./radio";
import { REWARD_WIDTH, Reward } from "./reward";
import type { Room } from "./room";
import type { Limb, Piece, Sim } from "./sim";
import { Shade } from "./shade";
import { Sleigh } from "./sleigh";
import { SleighPicture } from "./sleigh-picture";
import { backBoughs, hang, paintBough, paintFront, paintTrunk } from "./tree";
import { Wind } from "./wind";
import { paintPresent } from "./wrapping";

const WIRE = 0x16301f;
const FIRELIGHT = 0xff9a3c;
const LAMPLIGHT = 0xffc885;
/** What the floor lamp adds to the light on everything. */
const LAMP: Rgb = [0.15, 0.115, 0.07];
/** How far the banner is above the lowest of the floor that's clear of the system's gestures, in metres. */
const BANNER_UP = 1.05;
/** The same for the reward, before it's enlarged to suit the screen. */
const REWARD_UP = 1.18;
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
 * and then only moved, with the light of the moment laid over it. The scene is in metres, and the
 * camera says how much of it is on screen.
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
    sleigh: new Container(),
    hills: new Container(),
    cottage: new Container(),
    snow: new Container(),
    interior: new Container(),
    dusk: new Container(),
    firelight: new Container(),
    rug: new Container(),
    floorShade: new Container(),
    furniture: new Container(),
    globe: new Container(),
    candles: new Container(),
    cat: new Container(),
    dial: new Container(),
    needle: new Container(),
    tuner: new Container(),
    knob: new Container(),
    lampLight: new Container(),
    dimmer: new Container(),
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
    presentShade: new Container(),
    presents: new Container(),
    shadows: new Container(),
    threads: new Container(),
    ornaments: new Container(),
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
  private shade!: Shade;
  private firelight!: Firelight;
  readonly wind = new Wind();
  private snowfall!: Snowfall;
  readonly sleigh = new Sleigh();
  readonly globe = new SnowGlobe();
  private sleighPicture!: SleighPicture;
  /** The middle of the sleigh and its reindeer, and how far inside the window that is, from 0 to 1. */
  private sleighAt: { x: number; y: number; inside: number } | null = null;
  /** The logs that are out of the basket. */
  private sticks: Container[] = [];
  /** Holds the banner and the reward, over everything else. */
  private readonly notice = new Container();
  readonly banner: Banner;
  readonly reward = new Reward();
  private screen: Screen = { left: -1, right: 1, top: 1, below: 0 };
  private bannerAt = 0;
  private catPicture!: CatPicture;
  private scale = 1;
  private time = 0;
  private resizedAt = -Infinity;
  private repaint: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly app: Application,
    private readonly sim: Sim,
    private readonly lights: Lights,
    private readonly room: Room,
    private readonly radio: Radio,
    private readonly cat: Cat,
    private readonly hearth: Hearth,
    private readonly camera: Camera,
    /** What the banner says. */
    invitation: string,
    /** How much of the bottom of the screen the system keeps for its own gestures, in pixels. */
    private readonly edge: () => number,
  ) {
    this.banner = new Banner(invitation);
    this.notice.addChild(this.banner.shape, this.reward.shape);
    this.lighting = new Lighting(app.renderer);
    this.weave = new TilingSprite({ texture: Texture.from(paintWeave()) });
    this.weave.blendMode = "multiply";
    this.weave.tileScale.set(1 / app.renderer.resolution);
    this.scene.addChild(...Object.values(this.layers));
    this.halos = new Glows(this.front);
    app.stage.addChild(this.scene, this.lighting.shade, this.vignette, this.front, this.notice, this.weave, this.marker);
    this.resize();
  }

  /** Fits the scene to the screen. While the screen is being resized, the picture is only painted once it stops. */
  resize() {
    const { width, height } = this.app.screen;
    const frame = fitRoom(width, height, this.edge());
    const { scale, left, right, top, below } = frame;
    this.scale = scale;
    this.screen = { left, right, top, below };
    this.camera.fit(frame);
    this.sim.fit(left, right, top);
    this.lights.fit(top);
    this.room.fit(top);
    this.vignette.scale.set(scale, -scale);
    this.vignette.position.set(0, height);
    this.weave.setSize(width, height);
    this.lighting.fit(width, height);

    const now = performance.now();
    clearTimeout(this.repaint);
    if (now - this.resizedAt > REPAINT_AFTER * 2) this.paint();
    else this.repaint = setTimeout(() => this.paint(), REPAINT_AFTER);
    this.resizedAt = now;
    this.draw(0);
  }

  /** Moves the scene to what the camera sees. */
  private aim() {
    const { x, y, scale } = this.camera;
    const [left, floor] = [-x * scale, this.app.screen.height + y * scale];
    for (const layer of [this.scene, this.front, this.marker, this.notice]) {
      layer.position.set(left, floor);
      layer.scale.set(scale, -scale);
    }
    this.lighting.aim(left, floor, scale);
  }

  draw(seconds: number) {
    this.time += seconds;
    this.aim();
    const low = this.camera.y + this.camera.frame.below - BELOW_FLOOR;
    if (this.camera.isWaiting) this.bannerAt = low + BANNER_UP;
    this.banner.draw(seconds, 0, this.bannerAt);
    const size = Math.min((this.camera.frame.across * 0.97) / REWARD_WIDTH, 1.3);
    this.reward.draw(seconds, 0, low + REWARD_UP * size, size);
    const t = this.time;
    this.fire.draw(this.hearth);
    this.moveSticks();
    this.wind.step(seconds);
    this.snowfall.draw(seconds, this.wind);
    this.layers.candles.children.forEach((flame, i) => {
      flame.scale.set(1 + 0.05 * Math.sin(t * 9 + i * 2), 1 + 0.09 * Math.sin(t * 7.3 + i) + 0.05 * Math.sin(t * 17 + i * 3));
      flame.skew.x = 0.09 * Math.sin(t * 3.1 + i * 1.7);
    });
    this.globe.step(seconds);
    this.moveGlobe();
    this.catPicture.draw(this.cat, CAT.x, CAT.y);
    for (const { limb, shape } of this.foliage) follow(shape, limb.body);
    this.movePieces();
    this.moveLights();
    this.tellTime();
    this.sleigh.step(seconds, daylight(this.room.hours).dark);
    this.sleighAt = this.sleighPicture.draw(this.sleigh, this.layers.moon.position, t);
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
    this.sleighPicture = new SleighPicture(top, sharpness);
    layers.sleigh.addChild(this.sleighPicture.shape);
    layers.hills.addChild(paintHills(top, sharpness));
    layers.cottage.addChild(paintCottageLight(top, sharpness));
    this.snowfall = new Snowfall(top, sharpness);
    layers.snow.addChild(this.snowfall.shape);

    const stones: Stone[] = [];
    const interior = layers.interior.addChild(paintInterior(screen, sharpness, stones));
    this.firelight = new Firelight(stones, sharpness);
    layers.firelight.addChild(this.firelight.shape);
    layers.rug.addChild(paintRug(sharpness));
    this.shade = new Shade(screen, interior, this.sim.presents.all.length, sharpness / 2);
    layers.dusk.addChild(this.shade.walls);
    layers.floorShade.addChild(this.shade.floor);
    layers.presentShade.addChild(this.shade.underPresents);
    layers.furniture.addChild(paintFurniture(screen, sharpness));
    this.fillGlobe(sharpness);
    for (const { x, y } of CANDLES) {
      const flame = new Container({ x, y });
      flame.addChild(paintCandleFlame(sharpness));
      layers.candles.addChild(flame);
    }
    this.catPicture = new CatPicture(sharpness);
    layers.cat.addChild(this.catPicture.shape);
    layers.dial.addChild(paintDial(sharpness));
    layers.dial.position.set(RADIO.x + DIAL.x, RADIO.y + DIAL.y);
    layers.needle.addChild(paintNeedle(sharpness));
    layers.tuner.addChild(paintKnob(sharpness));
    layers.tuner.position.set(RADIO.x - KNOB.x, RADIO.y + KNOB.y);
    layers.knob.addChild(paintKnob(sharpness));
    layers.knob.position.set(RADIO.x + KNOB.x, RADIO.y + KNOB.y);
    layers.lampLight.addChild(paintLampLight(sharpness));
    layers.dimmer.addChild(paintDimmer(sharpness));
    layers.dimmer.position.set(DIMMER.x, DIMMER.y);
    const { x, y, face } = clockPlace(top);
    layers.sunMark.addChild(paintDayMark("sun", face * 0.15, sharpness));
    layers.moonMark.addChild(paintDayMark("moon", face * 0.15, sharpness));
    for (const mark of [layers.sunMark, layers.moonMark]) mark.position.set(x, y - face * 0.38);
    layers.hourHand.addChild(paintHand(face * 0.5, face * 0.045, sharpness));
    layers.minuteHand.addChild(paintHand(face * 0.78, face * 0.032, sharpness));
    for (const hand of [layers.hourHand, layers.minuteHand]) hand.position.set(x, y);
    this.fire = new Fire(sharpness);
    layers.fire.addChild(this.fire.shape);
    const log = paintLog(sharpness);
    this.sticks = Array.from({ length: MOST_OUT }, () => {
      const stick = layers.held.addChild(new Container());
      const sprite = stick.addChild(new Sprite(log.texture));
      sprite.anchor.set(0.5);
      sprite.scale.copyFrom(log.scale);
      return stick;
    });
    log.destroy();
    this.vignette.addChild(paintVignette(this.camera.frame.across, this.camera.frame.up));

    this.banner.shape.addChild(this.banner.paint(sharpness));
    this.reward.paint(sharpness);
    this.paintTree(sharpness);
    this.hangBulbs(sharpness);
    layers.wires.addChild(this.wires);
    layers.threads.addChild(this.threads);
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
    for (const layer of [...Object.values(this.layers), this.vignette, this.banner.shape, this.reward.shape]) {
      collect(layer);
      for (const child of layer.removeChildren()) child.destroy({ children: true });
    }
    for (const texture of textures) texture.destroy(true);
  }

  private paintTree(sharpness: number) {
    const { layers, sim } = this;
    layers.trunk.addChild(paintTrunk(sim.treeTop, sharpness), paintCover(sharpness));
    backBoughs(sim.limbs).forEach((bough, i) => {
      const shape = layers.boughs.addChild(new Container());
      const sprite = shape.addChild(paintBough(bough, sharpness, i + 200));
      sprite.tint = 0x8f9d93;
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

  /** Puts the snow in the globe, if the room is wide enough for the bookcase it's on. */
  private fillGlobe(sharpness: number) {
    const { globe } = this.layers;
    globe.position.set(GLOBE.x, GLOBE.y);
    if (!hasBookcase(this.screen)) return;
    const { texture } = softCircle(Math.max(sharpness * 0.03, 8), 0xffffff);
    for (const _ of this.globe.snow) {
      const flake = globe.addChild(new Sprite(texture));
      flake.anchor.set(0.5);
    }
  }

  private moveGlobe() {
    const { snow } = this.globe;
    this.layers.globe.children.forEach((flake, i) => {
      const { x, y, near } = snow[i]!;
      flake.position.set(x, y);
      flake.setSize(0.022 + 0.012 * near);
      flake.alpha = 0.6 + 0.4 * near;
    });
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
        shape.addChild(off, on);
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

  /** Moves the logs that are out of the basket. One that's nearly in the fire goes behind its front flames. */
  private moveSticks() {
    const { sticks } = this.hearth;
    this.sticks.forEach((shape, i) => {
      const stick = sticks[i];
      shape.visible = stick !== undefined;
      if (!stick) return;
      const layer = stick.isGoingIn ? this.fire.inside : this.layers.held;
      if (shape.parent !== layer) layer.addChild(shape);
      shape.position.set(stick.x, stick.y);
      shape.rotation = stick.angle;
    });
  }

  private movePieces() {
    const { ornaments, held, presents } = this.layers;
    for (const { piece, body, shape, light, shadow } of this.pieces) {
      follow(shape, body);
      // What's in the fire is further back, and comes out towards the room.
      const depth = this.sim.depth(piece, body);
      const size = 1 - 0.55 * depth;
      shape.scale.set(size * (piece.turn === 0 ? 1 : Math.cos(piece.turn)), size);
      if (light) counterTurn(light, -shape.rotation);
      const isHeld = this.sim.isHeld(piece);
      const layer = isHeld ? held : depth > 0.5 ? this.fire.inside : ornaments;
      if (shape.parent !== layer) layer.addChild(shape);
      shadow.position.set(shape.x + piece.plan.radius * 0.3, shape.y - piece.plan.radius * 0.4);
      shadow.alpha = isHeld ? 0 : 0.75 * (1 - depth);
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
      // The unlit glass shows through as the bulb dims.
      const bright = this.lights.brightness(bulb);
      lit.alpha = Math.min(bright, 1);
      out.visible = bright < 1;
    }
  }

  /** Turns the clock's hands, and moves the sun or the moon across the window. */
  private tellTime() {
    const { hours, lamp } = this.room;
    const { sun, moon, sunMark, moonMark, hourHand, minuteHand, dimmer, lampLight, dial, needle, tuner, knob } = this.layers;
    hourHand.rotation = (-hours * Math.PI) / 6;
    minuteHand.rotation = -hours * Math.PI * 2;
    const { body, across } = inTheSky(hours);
    sun.visible = sunMark.visible = body === "sun";
    moon.visible = moonMark.visible = body === "moon";
    const { left, right, bottom, top } = windowPlace(this.screen.top);
    const x = left + (right - left) * across;
    const y = bottom + (top - bottom) * (0.32 + 0.44 * Math.sin(across * Math.PI));
    for (const orb of [sun, moon]) orb.position.set(x, y);
    dimmer.rotation = (0.5 - this.room.dimmer.level) * SWEEP;
    lampLight.alpha = lamp;
    dial.alpha = this.radio.volume > 0 ? 1 : 0;
    needle.position.set(RADIO.x + DIAL.x + onDial(this.radio.needle), RADIO.y + DIAL.y);
    tuner.rotation = (0.5 - this.radio.needle / (STATIONS.length - 1)) * SWEEP;
    knob.rotation = (0.5 - this.radio.volume) * SWEEP;
  }

  /** Lights the room, from the window, the floor lamp, the fire, and the tree. */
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
    const { burning, heat, flare, duck, draft } = this.hearth;
    const { presents } = this.sim;
    this.firelight.draw(this.hearth, dark);
    this.shade.draw(this.hearth, presents.all.map((present) => ({ present, isHeld: presents.isHeld(present) })), dark, lamp);
    layers.cottage.alpha = dark;
    const night = dark * (1 - 0.2 * lamp);
    const { top } = this.screen;
    const hearth = { x: FIRE.x, y: FIRE.bottom + 0.45 };
    const shade = FLOOR_LAMP;
    const cottage = cottagePlace(top);
    const lit: Glow[] = [
      { ...hearth, reach: 6.6 + 2.4 * heat, color: FIRELIGHT, strength: (0.52 + 0.3 * burning + 0.2 * heat + 0.2 * flare + 0.18 * draft) * (1 - 0.45 * duck) * (0.25 + 0.75 * dark ** 2) },
      // A hot fire lights the whole room.
      { x: FIRE.x + 1.6, y: 2.6, reach: 11, color: FIRELIGHT, strength: (0.5 * heat + 0.12 * flare + 0.12 * draft) * (0.92 + 0.16 * burning) * (0.1 + 0.9 * dark ** 2) },
      { ...hearth, reach: 1.5, color: 0xff7a48, strength: 0.25 + 0.4 * dark ** 2 },
      // The fire on the rug.
      { x: RUG.x, y: RUG.y + 0.2, reach: 2.4, color: FIRELIGHT, strength: (0.14 + 0.12 * burning + 0.16 * heat) * dark },
      // The lamp, through its shade, up the wall, and down on the armchair.
      { ...shade, reach: 4.4, color: LAMPLIGHT, strength: 0.34 * lamp },
      { ...shade, reach: 0.7, color: 0xffffff, strength: 0.9 * lamp },
      { x: shade.x, y: shade.y + 1, reach: 1.3, color: LAMPLIGHT, strength: 0.22 * lamp },
      { ...CAT, reach: 2.3, color: LAMPLIGHT, strength: 0.42 * lamp },
      // What the tree and the fire throw on the wall beyond the window.
      { x: 3.6, y: 3.4, reach: 3, color: 0xffb070, strength: 0.3 * dark },
      { ...DIMMER, reach: 0.35, color: 0xffc27a, strength: 0.5 * night },
      { x: cottage.x, y: cottage.y + 0.13, reach: 0.34, color: 0xffd9a0, strength: 0.8 * dark },
    ];
    const halos: Glow[] = [
      { ...hearth, reach: 3.2, color: FIRELIGHT, strength: (0.06 + 0.1 * burning + 0.08 * heat + 0.12 * flare + 0.1 * draft) * (1 - 0.6 * duck) * (0.4 + 0.6 * night) },
      { ...shade, reach: 1.3, color: LAMPLIGHT, strength: 0.26 * lamp },
    ];
    CANDLES.forEach(({ x, y }, i) => {
      const flicker = 1 + 0.12 * Math.sin(this.time * 8.3 + i * 2.6);
      lit.push({ x, y: y + 0.04, reach: 0.28, color: 0xffffff, strength: dark }, { x, y, reach: 1.1, color: 0xffb765, strength: 0.32 * dark * flicker });
      halos.push({ x, y: y + 0.04, reach: 0.4, color: 0xffb04a, strength: (0.1 + 0.3 * night) * flicker });
    });
    if (this.radio.volume > 0) {
      const place = { x: RADIO.x + DIAL.x, y: RADIO.y + DIAL.y };
      lit.push({ ...place, reach: 0.2, color: 0xffffff, strength: dark }, { ...place, reach: 0.9, color: 0xffb04a, strength: 0.35 * dark });
      halos.push({ ...place, reach: 0.35, color: 0xffb04a, strength: 0.1 + 0.25 * night });
    }
    // The sky is a little brighter behind the sleigh.
    if (this.sleighAt) {
      const { inside, ...place } = this.sleighAt;
      lit.push({ ...place, reach: 1.3, color: 0xb8c4f0, strength: 0.5 * inside * dark });
    }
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
    const { glow } = this.reward;
    for (const { bulb, shape } of this.lamps) {
      if (!bulb.lit) continue;
      const bright = this.lights.brightness(bulb);
      const sparkle = Math.max(bright - 1, 0);
      // While the reward is there, a wave of brighter light goes up the tree.
      const wave = glow * (0.5 + 0.5 * Math.sin(this.time * 3.4 - shape.y * 2.2)) ** 2;
      const bx = shape.x + Math.sin(bulb.angle) * BULB_DROP;
      const by = shape.y - Math.cos(bulb.angle) * BULB_DROP;
      lit.push(
        { x: bx, y: by, reach: 0.85, color: bulb.color, strength: (0.05 + 0.13 * dark ** 2) * (bright + wave) },
        { x: bx, y: by, reach: 0.15, color: 0xffffff, strength: (0.3 + 0.35 * dark) * Math.min(bright, 1) },
      );
      halos.push({
        x: bx,
        y: by,
        reach: 0.18 + 0.1 * night + 0.14 * wave + 0.2 * sparkle,
        color: bulb.color,
        strength: (0.12 + 0.2 * night) * bright + 0.25 * wave + 0.4 * sparkle,
      });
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
