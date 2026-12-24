import type { Sprite } from "pixi.js";
import type { Screen } from "./interior";
import { ARMCHAIR, BASKET, FLOOR_LAMP, FOOTSTOOL, KNITTING, RACK, RADIO, RUG, SLIPPERS, STOCKINGS } from "./layout";
import { around, css, mix, paint, type Pen } from "./paint";
import { STATIONS } from "./radio";
import { between, seeded } from "./random";
import { drawBead, drawBoard, drawForm, drawKnit, drawLine, drawOval, drawTurned, inside, shadowed } from "./strokes";
import { drawBow, drawHolly } from "./trimmings";

const WALNUT = 0x7a4526;
const VELVET = 0x3f6a4c;
const BRASS = 0xc99537;
const WINE = 0x8f2f35;
const CREAM = 0xf1e4c6;

/** The furniture around the fire, from the back to the front, all standing on or beside one rug. */
export function paintFurniture({ left, right, below }: Screen, sharpness: number): Sprite {
  return paint({ left, right, bottom: -below, top: FLOOR_LAMP.y + 0.6 }, sharpness, (pen) => {
    drawLamp(pen, sharpness);
    drawRadio(pen, sharpness);
    drawStockings(pen, sharpness);
    drawFirewood(pen, sharpness);
    drawArmchair(pen, sharpness);
    drawKnitting(pen, sharpness);
    drawFootstool(pen, sharpness);
    drawSupper(pen, sharpness);
    drawSlippers(pen, sharpness);
  });
}

/** The rug that the furniture stands on. */
export function paintRug(sharpness: number): Sprite {
  const { x, y, half } = RUG;
  return paint({ left: x - half - 0.1, right: x + half + 0.1, bottom: y - half * 0.25 - 0.1, top: y + half * 0.25 + 0.1 }, sharpness, drawRug);
}

/** The soft shadow that something standing at `y` casts on the floor around its foot. */
export function drawGround(pen: Pen, x: number, y: number, half: number) {
  pen.save();
  pen.translate(x, y);
  pen.scale(half, half * 0.26);
  const shade = pen.createRadialGradient(0, 0, 0.35, 0, 0, 1);
  shade.addColorStop(0, css(0x1c0d0a, 0.6));
  shade.addColorStop(1, css(0x1c0d0a, 0));
  pen.fillStyle = shade;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

/** A rug of braided rags, coiled round and round, which the armchair's front feet stand on. */
function drawRug(pen: Pen) {
  const random = seeded(89);
  const bands = [0x7d2f2c, 0xc9a36a, 0x3f5a52, 0xb9853f, 0x7d2f2c, 0xd9c08e, 0x3f5a52, 0x8f3a34];
  const braids = 20;
  const wide = RUG.half / braids;
  pen.save();
  pen.translate(RUG.x, RUG.y);
  pen.scale(1, 0.25);
  drawOval(pen, 0x1c0d0a, 0.02, -0.1, RUG.half * 1.015, RUG.half * 1.015, 0.55);
  drawOval(pen, 0x4a2a20, 0, 0, RUG.half);
  for (let braid = 0; braid < braids; braid++) {
    const far = RUG.half - (braid + 0.5) * wide;
    const color = bands[Math.floor((braid * bands.length) / braids)]!;
    const plaits = Math.max(6, Math.round((far * Math.PI * 2) / 0.085));
    for (let i = 0; i < plaits; i++) {
      const [a, b] = [(i / plaits) * Math.PI * 2, ((i + 1.15) / plaits) * Math.PI * 2];
      const rag = mix(color, [0xf3dfb4, 0x2a1512, color, 0x9a7a52][i % 4]!, between(random, 0.08, 0.34));
      for (const [lean, tone] of [[1, rag], [-1, mix(rag, 0x1c0d0a, 0.18)]] as const) {
        const [near, off] = [far + lean * wide * 0.26, far - lean * wide * 0.12];
        pen.strokeStyle = css(tone);
        pen.lineWidth = wide * 0.52;
        pen.beginPath();
        pen.moveTo(Math.cos(a) * near, Math.sin(a) * near);
        pen.lineTo(Math.cos(b) * off, Math.sin(b) * off);
        pen.stroke();
        pen.strokeStyle = css(0xfff0cc, 0.16);
        pen.lineWidth = wide * 0.12;
        pen.stroke();
      }
    }
    pen.strokeStyle = css(0x24100c, 0.42);
    pen.lineWidth = wide * 0.14;
    pen.beginPath();
    pen.arc(0, 0, far - wide / 2, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.restore();
}

/** A set of burled walnut shaped like a church window, with gold cloth behind its fretwork, and a dial between two knobs. */
function drawRadio(pen: Pen, sharpness: number) {
  const random = seeded(83);
  const { x, y, width, height } = RADIO;
  const [half, up] = [width / 2, height / 2];
  const arch = (w: number, low: number, high: number) =>
    new Path2D(`M${-w} ${low} L${-w} ${high - w * 0.95} C${-w} ${high - w * 0.25} ${-w * 0.42} ${high - w * 0.02} 0 ${high} C${w * 0.42} ${high - w * 0.02} ${w} ${high - w * 0.25} ${w} ${high - w * 0.95} L${w} ${low} Z`);
  pen.save();
  pen.translate(x, y);
  const body = arch(half - 0.012, -up + 0.03, up);
  shadowed(pen, sharpness, 0.12, 0.04, -0.02, () => {
    pen.fillStyle = css(WALNUT);
    pen.fill(body);
  });
  drawForm(pen, body, 0x8a4c26, [-half, -up, width, height], random, { strokes: 60, angle: 1.4, light: 0.5 });
  // Burl, in little whirls.
  inside(pen, body, () => {
    for (let i = 0; i < 46; i++) {
      const [bx, by] = [between(random, -half, half), between(random, -up, up)];
      for (let ring = 1; ring < 4; ring++) {
        pen.strokeStyle = css(ring % 2 ? 0x3c1c0e : 0xd9925a, 0.24);
        pen.lineWidth = 0.004;
        pen.beginPath();
        pen.ellipse(bx, by, ring * 0.012, ring * 0.019, random() * 3, 0.4, 5.4);
        pen.stroke();
      }
    }
  });
  drawLine(pen, body, 0x3a1a0e, 0.01, 0.8);
  drawLine(pen, arch(half - 0.03, -up + 0.05, up - 0.02), 0xe8bf7a, 0.006, 0.85);
  shadowed(pen, sharpness, 0.03, 0, -0.01, () => drawBoard(pen, -half, -up, width, 0.04, 0x5c3018, random, 0.008));

  const speaker = arch(0.215, -0.065, 0.235);
  pen.fillStyle = css(0xc79a4e);
  pen.fill(speaker);
  inside(pen, speaker, () => {
    pen.lineWidth = 0.004;
    for (let i = -30; i < 60; i++) {
      pen.strokeStyle = css(i % 2 ? 0x7a5120 : 0xf4d794, 0.5);
      pen.beginPath();
      pen.moveTo(-0.24, i * 0.01);
      pen.lineTo(0.24, i * 0.01 - 0.12);
      pen.moveTo(-0.24, i * 0.01 - 0.12);
      pen.lineTo(0.24, i * 0.01);
      pen.stroke();
    }
    const deep = pen.createLinearGradient(0, 0.24, 0, 0.02);
    deep.addColorStop(0, css(0x2a1208, 0.7));
    deep.addColorStop(1, css(0x2a1208, 0));
    pen.fillStyle = deep;
    pen.fillRect(-0.24, -0.07, 0.48, 0.32);
    // The fretwork, three pointed windows under a round one.
    const fret = "M-.075 -.08 L-.075 .24 M.075 -.08 L.075 .24 M-.215 .03 Q-.18 .1 -.145 .13 Q-.11 .1 -.075 .03 M-.075 .05 Q-.04 .12 0 .15 Q.04 .12 .075 .05 M.075 .03 Q.11 .1 .145 .13 Q.18 .1 .215 .03 M-.03 .19 A.03 .03 0 1 0 .03 .19 A.03 .03 0 1 0 -.03 .19";
    shadowed(pen, sharpness, 0.02, 0.006, -0.008, () => drawLine(pen, fret, 0x6a371c, 0.024));
    drawLine(pen, fret, 0xc98a52, 0.006, 0.8);
  });
  drawLine(pen, speaker, 0x4a2412, 0.018);
  drawLine(pen, speaker, 0xd9a05e, 0.005, 0.8);

  // A brass frame around the dial.
  pen.fillStyle = css(0x4a2c12);
  pen.beginPath();
  pen.roundRect(DIAL.x - 0.135, DIAL.y - 0.07, 0.27, 0.14, 0.03);
  pen.fill();
  pen.strokeStyle = css(0xe4b654);
  pen.lineWidth = 0.012;
  pen.stroke();
  pen.fillStyle = css(0x8a6a38);
  pen.fillRect(DIAL.x - DIAL.width / 2, DIAL.y - DIAL.height / 2, DIAL.width, DIAL.height);
  for (const x of [-KNOB.x, KNOB.x]) drawOval(pen, 0x2a1208, x, KNOB.y - 0.008, 0.062, 0.06, 0.55);
  pen.restore();
}

/** A Bakelite knob with a brass cap. */
function drawKnob(pen: Pen, x: number, y: number) {
  drawBead(pen, x, y, 0.056, 0x4a2416);
  for (let i = 0; i < 18; i++) {
    const angle = (i * Math.PI) / 9;
    drawLine(pen, `M${x + Math.cos(angle) * 0.043} ${y + Math.sin(angle) * 0.043} L${x + Math.cos(angle) * 0.054} ${y + Math.sin(angle) * 0.054}`, 0x1c0c08, 0.004, 0.7);
  }
  drawBead(pen, x, y, 0.024, BRASS);
}

/** Where the dial and the volume knob are, from the middle of the radio. The tuning knob is as far to the left. */
export const DIAL = { x: 0, y: -RADIO.height / 2 + 0.12, width: 0.22, height: 0.1 };
export const KNOB = { x: 0.21, y: -RADIO.height / 2 + 0.12 };

/** One of the radio's knobs, with a mark that points up. */
export function paintKnob(sharpness: number): Sprite {
  return paint(around(0.07), sharpness, (pen) => {
    drawKnob(pen, 0, 0);
    pen.fillStyle = css(0xfff0c4);
    pen.beginPath();
    pen.roundRect(-0.006, 0.022, 0.012, 0.03, 0.005);
    pen.fill();
  });
}

/** How far a place on the dial is from its middle, where 0 is the first station, 1 is the second, and so on. */
export function onDial(needle: number): number {
  return (needle / (STATIONS.length - 1) - 0.5) * DIAL.width * 0.76;
}

/** The needle that shows what the radio is tuned to. */
export function paintNeedle(sharpness: number): Sprite {
  return paint(around(DIAL.height / 2), sharpness, (pen) => {
    pen.fillStyle = css(0xc2202a);
    pen.fillRect(-0.003, -DIAL.height / 2, 0.006, DIAL.height);
  });
}

/** The dial, lit from behind, with a mark for each station. */
export function paintDial(sharpness: number): Sprite {
  const { width, height } = DIAL;
  return paint({ left: -width / 2, right: width / 2, bottom: -height / 2, top: height / 2 }, sharpness, (pen) => {
    const glow = pen.createRadialGradient(0, -0.01, 0, 0, 0, width * 0.6);
    glow.addColorStop(0, "#fff0b0");
    glow.addColorStop(0.6, "#ffc65e");
    glow.addColorStop(1, "#d9862c");
    pen.fillStyle = glow;
    pen.fillRect(-width / 2, -height / 2, width, height);
    for (let i = 1; i < 20; i++) {
      const x = -width / 2 + (i * width) / 20;
      drawLine(pen, `M${x} .012 L${x} ${i % 5 ? 0.024 : 0.036}`, 0x5a2c0c, 0.003);
    }
    drawLine(pen, `M${-width / 2 + 0.01} .008 L${width / 2 - 0.01} .008`, 0x5a2c0c, 0.003);
    STATIONS.forEach((_, station) => drawOval(pen, 0x6a3a12, onDial(station), -0.02, 0.011, 0.007));
  });
}

/** Moves the pen to the armchair's foot, at its size. */
function atArmchair(pen: Pen, draw: () => void) {
  pen.save();
  pen.translate(ARMCHAIR.x, ARMCHAIR.y);
  pen.scale(ARMCHAIR.size, ARMCHAIR.size);
  draw();
  pen.restore();
}

/** A wing chair in green velvet, turned to its left towards the fire, so its back is at the left and its far arm at the right. */
function drawArmchair(pen: Pen, sharpness: number) {
  const random = seeded(131);
  drawGround(pen, ARMCHAIR.x + 0.05, ARMCHAIR.y + 0.06, 1.05);
  const velvet = (outline: string, box: readonly [number, number, number, number], tone = 0, light = 0.3) => {
    const path = new Path2D(outline);
    const color = tone < 0 ? mix(VELVET, 0x10201a, -tone) : mix(VELVET, 0xe6d79a, tone);
    shadowed(pen, sharpness, 0.07, 0.015, -0.02, () => {
      pen.fillStyle = css(color);
      pen.fill(path);
    });
    drawForm(pen, path, color, box, random, { strokes: 50, angle: 1.3, light, dark: 0.55 });
    inside(pen, path, () => drawDamask(pen, box));
    drawLine(pen, path, 0x16281e, 0.012, 0.75);
    // Piping catches the light along the seams.
    drawLine(pen, path, 0xa9c08a, 0.005, 0.55);
    return path;
  };
  atArmchair(pen, () => {
    for (const [x, y, size] of [[-0.55, 0, 1], [-0.2, -0.05, 1.1], [0.52, 0.04, 1]] as const) {
      drawTurned(pen, x, y, 0.2, [0.02, 0.028, 0.02, 0.036, 0.045].map((wide) => wide * size), WALNUT);
      drawBead(pen, x, y + 0.008, 0.018, BRASS);
    }
    velvet("M-.5 .2 C-.6 .8 -.64 1.5 -.5 1.72 C-.36 1.92 .12 1.9 .26 1.7 C.38 1.5 .32 .8 .3 .2 Z", [-0.62, 0.2, 0.96, 1.7], -0.35);
    const panel = velvet("M-.36 .5 C-.42 1 -.44 1.42 -.36 1.58 C-.24 1.78 .06 1.76 .16 1.58 C.24 1.4 .2 .9 .18 .5 Z", [-0.43, 0.5, 0.65, 1.25], -0.05, 0.4);
    inside(pen, panel, () => drawTufts(pen));
    velvet("M.2 .9 C.18 1.2 .15 1.5 .23 1.66 C.35 1.64 .43 1.42 .41 1.2 C.4 1.05 .46 1 .43 .9 Z", [0.15, 0.9, 0.31, 0.76], 0.04, 0.4);
    velvet("M.22 .2 L.22 .86 C.24 1.03 .5 1.06 .59 .94 C.65 .84 .59 .7 .6 .2 Z", [0.2, 0.2, 0.44, 0.84], -0.14);
    velvet("M-.3 .1 L.58 .13 L.58 .46 L-.3 .46 Z", [-0.3, 0.1, 0.88, 0.36], -0.2, 0.15);
    drawNails(pen, -0.26, 0.55, 0.145);
    velvet("M-.32 .47 C-.35 .61 -.26 .65 -.1 .65 L.4 .65 C.56 .65 .63 .61 .61 .49 C.59 .41 .5 .41 .4 .41 L-.2 .41 C-.28 .41 -.31 .41 -.32 .47 Z", [-0.34, 0.4, 0.96, 0.26], 0.1, 0.45);
    velvet("M-.6 .8 C-.7 1.2 -.68 1.62 -.52 1.72 C-.4 1.76 -.35 1.6 -.38 1.4 C-.4 1.2 -.3 1.05 -.34 .8 Z", [-0.68, 0.8, 0.38, 0.94], 0.05, 0.5);
    velvet("M-.64 .08 L-.63 .76 C-.71 .92 -.58 1.03 -.44 1.01 C-.27 .99 -.21 .86 -.28 .75 L-.27 .08 Z", [-0.7, 0.08, 0.49, 0.94], 0.08, 0.45);
    // The rolled end of its near arm, and a row of brass nails around it.
    drawLine(pen, "M-.3 .75 C-.25 .86 -.32 .96 -.44 .97 C-.57 .98 -.64 .88 -.59 .79 C-.54 .72 -.42 .75 -.42 .84 C-.42 .9 -.5 .91 -.51 .85", 0x16281e, 0.014, 0.7);
    drawLine(pen, "M-.3 .755 C-.25 .865 -.32 .965 -.44 .975 C-.57 .985 -.64 .885 -.59 .795", 0xb9cc96, 0.005, 0.6);
    for (let y = 0.13; y < 0.74; y += 0.042) for (const x of [-0.605, -0.3]) drawBead(pen, x, y, 0.0085, 0xd9a848);
    drawThrow(pen, sharpness, random);
  });
}

/** A faint pattern of leaves woven into velvet. */
function drawDamask(pen: Pen, [x, y, width, height]: readonly [number, number, number, number]) {
  const gap = 0.15;
  for (let row = 0; row * gap * 0.6 < height + gap; row++) {
    for (let col = 0; col * gap < width + gap; col++) {
      const [px, py] = [x + (col + (row % 2) / 2) * gap, y + row * gap * 0.6];
      for (const [turn, long] of [[0, 0.056], [0.85, 0.042], [-0.85, 0.042], [2.2, 0.03], [-2.2, 0.03], [Math.PI, 0.036]] as const) {
        drawHolly(pen, px, py, long, Math.PI / 2 + turn, 0x86a86e);
      }
      drawOval(pen, 0xd9c98a, px, py, 0.008);
    }
  }
  pen.fillStyle = css(VELVET, 0.72);
  pen.fillRect(x - 0.1, y - 0.1, width + 0.2, height + 0.2);
}

/** Buttons sunk into the chair's back, with the folds that run between them. */
function drawTufts(pen: Pen) {
  const [across, up] = [0.15, 0.15];
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 5; col++) {
      const [x, y] = [-0.42 + (col + (row % 2) / 2) * across, 0.68 + row * up];
      for (const side of [-1, 1]) {
        const fold = `M${x} ${y} Q${x + side * across * 0.2} ${y + up * 0.55} ${x + (side * across) / 2} ${y + up}`;
        drawLine(pen, fold, 0x122219, 0.02, 0.4);
        drawLine(pen, `M${x + 0.012} ${y} Q${x + side * across * 0.2 + 0.012} ${y + up * 0.55} ${x + (side * across) / 2 + 0.012} ${y + up}`, 0xc4d6a0, 0.007, 0.3);
      }
      drawOval(pen, 0x0e1a13, x, y - 0.004, 0.02, 0.018, 0.55);
      drawBead(pen, x, y, 0.013, 0x5a8562);
    }
  }
}

function drawNails(pen: Pen, from: number, to: number, y: number) {
  for (let x = from; x <= to; x += 0.042) drawBead(pen, x, y + (x - from) * 0.034, 0.0085, 0xd9a848);
}

/** A knitted throw with a fringe, folded over the chair's back. */
function drawThrow(pen: Pen, sharpness: number, random: () => number) {
  const outline = new Path2D("M-.38 1.76 C-.22 1.93 .02 1.93 .13 1.8 C.15 1.6 .1 1.4 .12 1.17 C.02 1.12 -.06 1.2 -.16 1.14 C-.24 1.1 -.3 1.17 -.37 1.13 C-.35 1.36 -.41 1.56 -.38 1.76 Z");
  for (let x = -0.36; x < 0.12; x += 0.024) {
    const y = 1.145 + 0.02 * Math.sin(x * 22);
    drawLine(pen, `M${x} ${y} q${between(random, -0.012, 0.012)} -.05 ${between(random, -0.014, 0.014)} ${between(random, -0.1, -0.075)}`, random() < 0.3 ? 0xb8463c : CREAM, 0.011);
  }
  shadowed(pen, sharpness, 0.08, 0.02, -0.03, () => {
    pen.fillStyle = css(CREAM);
    pen.fill(outline);
  });
  inside(pen, outline, () => {
    const bands: Record<number, number> = { 4: 0xb23a34, 5: 0xb23a34, 7: 0x35618a, 11: 0x2f6a4c, 12: 0x2f6a4c, 14: 0xb23a34, 18: 0x35618a, 19: 0x35618a, 21: 0xb23a34, 25: 0x2f6a4c, 26: 0x2f6a4c };
    drawKnit(pen, [-0.42, 1.08, 0.6, 0.86], 0.0265, (row) => bands[row] ?? null);
    for (const [x, wide, dark] of [[-0.29, 0.05, true], [-0.2, 0.04, false], [-0.1, 0.06, true], [0.0, 0.04, false], [0.09, 0.05, true]] as const) {
      drawLine(pen, `M${x} 1.9 C${x + 0.02} 1.6 ${x - 0.03} 1.4 ${x} 1.1`, dark ? 0x2a1512 : 0xffffff, wide, dark ? 0.16 : 0.18);
    }
    const over = pen.createLinearGradient(0, 1.92, 0, 1.66);
    over.addColorStop(0, css(0xffffff, 0.35));
    over.addColorStop(1, css(0xffffff, 0));
    pen.fillStyle = over;
    pen.fillRect(-0.45, 1.6, 0.65, 0.35);
  });
}

/** A ball of wool, wound this way and that. */
function drawYarn(pen: Pen, x: number, y: number, size: number, color: number, random: () => number) {
  drawBead(pen, x, y, size, color);
  const ball = new Path2D();
  ball.arc(x, y, size, 0, Math.PI * 2);
  inside(pen, ball, () => {
    for (let wind = 0; wind < 4; wind++) {
      pen.save();
      pen.translate(x, y);
      pen.rotate(wind * 0.8 + random());
      for (let i = -4; i <= 4; i++) {
        const at = (i * size) / 4.5;
        drawLine(pen, `M${-size} ${at} Q0 ${at + size * 0.4} ${size} ${at}`, i % 2 ? mix(color, 0xffffff, 0.4) : mix(color, 0x140a0c, 0.4), size * 0.075, wind === 3 ? 0.75 : 0.35);
      }
      pen.restore();
    }
  });
}

/** A willow basket of wool, with a scarf on the needles, and a strand that's got away. */
function drawKnitting(pen: Pen, sharpness: number) {
  const random = seeded(151);
  const { x, y } = KNITTING;
  drawGround(pen, x, y + 0.02, 0.44);
  pen.save();
  pen.translate(x, y);
  drawLine(pen, "M.2 .03 C.36 -.06 .34 .1 .46 .03 C.56 -.04 .5 -.08 .43 -.04 C.4 0 .54 .06 .64 -.02", 0x5a1518, 0.016, 0.5);
  drawLine(pen, "M.2 .035 C.36 -.055 .34 .105 .46 .035 C.56 -.035 .5 -.075 .43 -.035 C.4 .005 .54 .065 .64 -.015", 0xb8323a, 0.011);
  drawLine(pen, "M-.24 .3 C-.26 .72 .26 .72 .24 .3", 0x6e4a20, 0.034);
  drawLine(pen, "M-.24 .3 C-.26 .72 .26 .72 .24 .3", 0xc99a58, 0.014, 0.8);
  for (const [bx, by, size, color] of [[-0.13, 0.36, 0.125, 0xb8323a], [0.13, 0.35, 0.12, 0x3b6a94], [0.01, 0.42, 0.115, 0xeadcbc]] as const) drawYarn(pen, bx, by, size, color, random);
  for (const side of [-1, 1]) {
    drawLine(pen, `M${side * 0.02} .32 L${side * 0.21} .66`, 0x8a6a34, 0.018);
    drawLine(pen, `M${side * 0.02} .32 L${side * 0.21} .66`, 0xf0dca8, 0.009);
    drawBead(pen, side * 0.213, 0.665, 0.018, 0xc23a34);
  }

  drawWicker(pen, sharpness, new Path2D("M-.27 .33 C-.29 .18 -.24 .02 -.2 0 L.2 0 C.24 .02 .29 .18 .27 .33 Z"), 0.27, 0.33, 9, 15, random);
  // The scarf, over the rim.
  const scarf = new Path2D("M-.02 .4 C.06 .43 .12 .42 .17 .38 L.19 .12 C.13 .09 .07 .13 0 .1 Z");
  shadowed(pen, sharpness, 0.05, 0.01, -0.015, () => {
    pen.fillStyle = css(0xeadcbc);
    pen.fill(scarf);
  });
  inside(pen, scarf, () => drawKnit(pen, [-0.03, 0.08, 0.24, 0.36], 0.02, (row) => (row % 6 < 2 ? 0xb8323a : row % 6 === 3 ? 0x3b6a94 : null)));
  pen.restore();
}

/** A footstool with a needlepoint rose on it, and a fringe. */
function drawFootstool(pen: Pen, sharpness: number) {
  const random = seeded(157);
  const { x, y, width } = FOOTSTOOL;
  const half = width / 2;
  drawGround(pen, x, y + 0.03, width * 0.72);
  pen.save();
  pen.translate(x, y);
  for (const side of [-1, 1]) drawTurned(pen, side * (half - 0.1), 0, 0.24, [0.022, 0.034, 0.02, 0.04, 0.028, 0.045], WALNUT);
  const top = new Path2D(`M${-half} .25 C${-half - 0.03} .42 ${-half + 0.08} .48 ${-half + 0.2} .49 L${half - 0.2} .49 C${half - 0.08} .48 ${half + 0.03} .42 ${half} .25 C${half * 0.6} .2 ${-half * 0.6} .2 ${-half} .25 Z`);
  for (let fx = -half + 0.01; fx < half; fx += 0.017) {
    const fy = 0.22 + 0.03 * (fx / half) ** 2;
    drawLine(pen, `M${fx} ${fy} L${fx + between(random, -0.004, 0.004)} ${fy - between(random, 0.045, 0.06)}`, random() < 0.5 ? 0xe2b45a : 0xa8772c, 0.009);
  }
  shadowed(pen, sharpness, 0.07, 0.01, -0.02, () => {
    pen.fillStyle = css(WINE);
    pen.fill(top);
  });
  drawForm(pen, top, WINE, [-half, 0.2, width, 0.3], random, { strokes: 30, light: 0.4 });
  inside(pen, top, () => {
    // Stitches on canvas, a little cross at each hole.
    const gauge = 0.0175;
    const leaves = [[-0.13, 0.345], [0.13, 0.345], [-0.1, 0.4], [0.1, 0.395], [-0.08, 0.3], [0.08, 0.3]] as const;
    for (let sx = -half; sx < half; sx += gauge) {
      for (let sy = 0.2; sy < 0.5; sy += gauge) {
        const far = Math.hypot(sx, (sy - 0.35) * 1.1);
        const petal = far + 0.012 * Math.sin(Math.atan2(sy - 0.35, sx) * 5 + far * 60);
        const isLeaf = leaves.some(([lx, ly]) => Math.hypot((sx - lx) * 0.7, sy - ly) < 0.026);
        const bud = Math.hypot(Math.abs(sx) - 0.27, sy - 0.35);
        let color = mix(WINE, 0x2a0a10, 0.15 + 0.2 * random());
        if (petal < 0.085) color = petal < 0.025 ? 0xf6d27a : petal < 0.055 ? 0xe8848c : 0xf4b8ae;
        else if (isLeaf) color = 0x5f8a52;
        else if (bud < 0.03) color = 0xf0c0a8;
        else if (bud < 0.045) color = 0x5f8a52;
        else if (Math.abs(sy - 0.25) < 0.01 || Math.abs(sy - 0.455) < 0.01) color = 0xdcae52;
        drawLine(pen, `M${sx} ${sy} l${gauge * 0.8} ${gauge * 0.8}`, color, gauge * 0.62, 0.9);
      }
    }
    const round = pen.createLinearGradient(0, 0.5, 0, 0.2);
    round.addColorStop(0, css(0xffffff, 0.24));
    round.addColorStop(0.4, css(0xffffff, 0));
    round.addColorStop(1, css(0x14060a, 0.5));
    pen.fillStyle = round;
    pen.fillRect(-half - 0.05, 0.15, width + 0.1, 0.4);
  });
  drawLine(pen, `M${-half} .245 C${-half * 0.6} .2 ${half * 0.6} .2 ${half} .245`, 0x6e4a18, 0.018);
  drawLine(pen, `M${-half} .248 C${-half * 0.6} .203 ${half * 0.6} .203 ${half} .248`, 0xe8bf66, 0.009);
  pen.restore();
}

/** Cookies and milk, left out on the footstool. */
function drawSupper(pen: Pen, sharpness: number) {
  const { x, y } = FOOTSTOOL;
  pen.save();
  pen.translate(x, y + 0.48);
  pen.scale(1.3, 1.3);
  shadowed(pen, sharpness, 0.04, 0.01, -0.012, () => drawOval(pen, 0xf4ecd8, -0.09, 0.012, 0.165, 0.028));
  drawOval(pen, 0x3b6a94, -0.09, 0.016, 0.155, 0.023);
  drawOval(pen, 0xfbf5e6, -0.09, 0.018, 0.14, 0.019);
  const cookie = (cx: number, cy: number, size: number, color: number) => {
    drawBead(pen, cx, cy, size, color);
    drawOval(pen, mix(color, 0xffe8b8, 0.35), cx - 0.004, cy + 0.006, size * 0.78, size * 0.7, 0.7);
  };
  cookie(-0.18, 0.046, 0.036, 0xc58a48);
  cookie(-0.01, 0.046, 0.036, 0xb87a3a);
  cookie(-0.1, 0.05, 0.04, 0xcf9650);
  for (const [cx, cy, color] of [[-0.19, 0.055, 0xc2303a], [-0.17, 0.04, 0x3a7a4a], [-0.02, 0.053, 0xc2303a], [0.005, 0.042, 0xc2303a], [-0.11, 0.06, 0x3a7a4a], [-0.09, 0.045, 0xc2303a]] as const) drawOval(pen, color, cx, cy, 0.0065);
  // A gingerbread man, sitting on top.
  drawLine(pen, "M-.1 .13 L-.1 .085 M-.135 .125 L-.065 .125 M-.1 .09 L-.125 .058 M-.1 .09 L-.075 .058", 0x7a4218, 0.032);
  drawBead(pen, -0.1, 0.168, 0.027, 0xb8743a);
  drawLine(pen, "M-.1 .13 L-.1 .088 M-.133 .125 L-.067 .125 M-.1 .09 L-.123 .06 M-.1 .09 L-.077 .06", 0xb8743a, 0.024);
  drawLine(pen, "M-.112 .16 q.012 -.01 .024 0", 0xfff4dc, 0.005);
  for (const [cx, cy] of [[-0.108, 0.176], [-0.092, 0.176], [-0.1, 0.13], [-0.1, 0.112]] as const) drawOval(pen, 0xfff4dc, cx, cy, 0.004);

  const glass = new Path2D("M.13 0 L.122 .19 L.248 .19 L.24 0 Z");
  shadowed(pen, sharpness, 0.05, 0.015, -0.01, () => {
    pen.fillStyle = css(0xdfe6e2, 0.75);
    pen.fill(glass);
  });
  const milk = pen.createLinearGradient(0.12, 0, 0.25, 0);
  milk.addColorStop(0, "#d8d2c2");
  milk.addColorStop(0.3, "#fffdf4");
  milk.addColorStop(1, "#c9c0ac");
  pen.fillStyle = milk;
  pen.fill(new Path2D("M.133 .008 L.127 .15 L.243 .15 L.237 .008 Z"));
  drawOval(pen, 0xfffef8, 0.185, 0.15, 0.058, 0.01);
  drawOval(pen, 0xffffff, 0.185, 0.19, 0.063, 0.011, 0.35);
  drawLine(pen, "M.146 .02 L.141 .175", 0xffffff, 0.008, 0.85);
  drawLine(pen, glass, 0xffffff, 0.004, 0.6);
  pen.restore();
}

/** A pair of felt slippers lined with fleece, one a little ahead of the other. */
function drawSlippers(pen: Pen, sharpness: number) {
  const random = seeded(163);
  const { x, y } = SLIPPERS;
  drawGround(pen, x, y + 0.05, 0.32);
  for (const side of [1, -1]) {
    pen.save();
    pen.translate(x + side * 0.1, y + (side > 0 ? 0.04 : 0));
    pen.rotate(side * -0.08);
    const sole = new Path2D("M-.082 .1 C-.095 .02 -.06 -.008 0 -.008 C.06 -.008 .095 .02 .082 .1 C.085 .2 .07 .285 0 .285 C-.07 .285 -.085 .2 -.082 .1 Z");
    shadowed(pen, sharpness, 0.05, 0.01, -0.02, () => {
      pen.fillStyle = css(0x3a2014);
      pen.fill(sole);
    });
    const felt = new Path2D("M-.076 .1 C-.088 .03 -.055 .004 0 .004 C.055 .004 .088 .03 .076 .1 C.08 .2 .066 .278 0 .278 C-.066 .278 -.08 .2 -.076 .1 Z");
    drawForm(pen, felt, 0x9a3a30, [-0.08, 0, 0.16, 0.28], random, { strokes: 24, light: 0.45 });
    // Tartan.
    inside(pen, felt, () => {
      for (let i = -3; i <= 3; i++) {
        drawLine(pen, `M${i * 0.032} -.02 L${i * 0.032} .15`, i % 2 ? 0x1f3a2c : 0xe8bf66, i % 2 ? 0.012 : 0.004, 0.6);
        drawLine(pen, `M-.1 ${0.06 + i * 0.032} L.1 ${0.06 + i * 0.032}`, i % 2 ? 0x1f3a2c : 0xe8bf66, i % 2 ? 0.012 : 0.004, 0.6);
      }
    });
    drawOval(pen, 0x5a3c28, 0, 0.19, 0.052, 0.066);
    for (let i = 0; i < 60; i++) {
      const [angle, far] = [random() * Math.PI * 2, between(random, 0.75, 1.15)];
      drawOval(pen, mix(0xf6ead0, 0xb89a72, random() * 0.6), Math.cos(angle) * 0.055 * far, 0.19 + Math.sin(angle) * 0.07 * far, 0.012);
    }
    drawBead(pen, 0, 0.108, 0.018, 0xf3e4c4);
    pen.restore();
  }
}

/** The wool of each stocking, and of its pattern, its heel, and its toe. */
const YARNS = [
  { wool: 0xd98a3d, trim: 0xf6e8cc, pattern: "paws" },
  { wool: 0xa8272f, trim: 0xf6e8cc, pattern: "snow" },
  { wool: 0x2f5d46, trim: 0xc23a3a, pattern: "zigzag" },
  { wool: 0xeadcbc, trim: 0x3b6a94, pattern: "hearts" },
] as const;

/** Small pictures knitted across a stocking, a stitch to each mark. */
const MOTIFS = {
  paws: ["#.#.#", ".....", ".###.", ".###.", "..#.."],
  snow: ["#..#..#", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "#..#..#"],
  zigzag: ["#...", "##.#", ".###", "..#."],
  hearts: [".#.#.", "#####", "#####", ".###.", "..#.."],
} as const;

/** Knitted stockings with thick cuffs, each on a loop from its hook, and already a little full. */
function drawStockings(pen: Pen, sharpness: number) {
  const random = seeded(167);
  STOCKINGS.forEach(({ x, toe, size }, i) => {
    const { wool, trim, pattern } = YARNS[i]!;
    pen.save();
    pen.translate(x, RACK.y);
    pen.rotate(toe * 0.05);
    pen.scale(toe * size, size);
    drawLine(pen, "M0 .01 L-.05 -.08 M0 .01 L.03 -.08", mix(trim, 0x24120f, 0.3), 0.018);
    drawLine(pen, "M0 .01 L-.05 -.08 M0 .01 L.03 -.08", trim, 0.01);
    if (i > 0) drawTreats(pen, i);
    const sock = new Path2D("M-.11 -.08 L.115 -.08 C.12 -.2 .09 -.36 .105 -.46 C.12 -.53 .27 -.51 .31 -.6 C.33 -.7 .25 -.755 .14 -.755 L0 -.735 C-.13 -.71 -.14 -.6 -.115 -.5 C-.1 -.36 -.125 -.2 -.11 -.08 Z");
    shadowed(pen, sharpness, 0.11, 0.03, -0.03, () => {
      pen.fillStyle = css(wool);
      pen.fill(sock);
    });
    drawForm(pen, sock, wool, [-0.14, -0.76, 0.46, 0.7], random, { strokes: 30, angle: 1.4, light: 0.3 });
    inside(pen, sock, () => {
      const motif = MOTIFS[pattern];
      const gauge = 0.0185;
      drawKnit(pen, [-0.15, -0.76, 0.48, 0.7], gauge, (row, stitch) => {
        const [sx, sy] = [-0.15 + (stitch + 0.5) * gauge, -0.76 + row * gauge];
        if (Math.hypot(sx + 0.11, sy + 0.65) < 0.09 || sx > 0.22) return trim;
        const line = 27 - row;
        const from = pattern === "zigzag" ? 3 : 5;
        if (line === from - 2 || line === from + motif.length + 1) return trim;
        const mark = motif[line - from];
        const wide = motif[0].length + (pattern === "zigzag" ? 0 : 1);
        return mark?.[stitch % wide] === "#" ? trim : null;
      });
      const round = pen.createLinearGradient(-0.13, 0, 0.13, 0);
      round.addColorStop(0, css(0x14080a, 0.3));
      round.addColorStop(0.35, css(0xffffff, 0.12));
      round.addColorStop(1, css(0x14080a, 0.35));
      pen.fillStyle = round;
      pen.fillRect(-0.14, -0.5, 0.27, 0.45);
    });
    // The cuff, of white fleece.
    shadowed(pen, sharpness, 0.05, 0, -0.018, () => {
      pen.fillStyle = css(0xe9dcc2);
      pen.beginPath();
      pen.roundRect(-0.14, -0.19, 0.285, 0.135, 0.06);
      pen.fill();
    });
    for (let k = 0; k < 150; k++) {
      const [cx, cy] = [between(random, -0.14, 0.145), between(random, -0.19, -0.055)];
      const up = (cy + 0.19) / 0.135;
      drawOval(pen, mix(0xc9b694, 0xfffcf2, up * 0.8 + random() * 0.35), cx, cy, between(random, 0.01, 0.019));
    }
    pen.restore();
  });
}

/** What's sticking out of the top of a stocking. */
function drawTreats(pen: Pen, which: number) {
  if (which !== 2) {
    const cane = "M.05 -.1 L.062 .045 C.066 .1 .13 .1 .128 .05";
    drawLine(pen, cane, 0xf8efe0, 0.03);
    for (let i = 0; i < 6; i++) drawLine(pen, `M${0.04 + i * 0.002} ${-0.07 + i * 0.026} l.026 .014`, 0xc2202a, 0.011);
    drawLine(pen, "M.075 .078 l.012 .022 M.118 .072 l.018 .014", 0xc2202a, 0.011);
  }
  if (which === 1) drawBead(pen, -0.045, -0.055, 0.05, 0xe8812a);
  if (which === 2) {
    // A little bear.
    for (const side of [-1, 1]) drawBead(pen, 0.01 + side * 0.044, 0.042, 0.022, 0x8a5a30);
    drawBead(pen, 0.01, 0, 0.062, 0xa06c3a);
    drawOval(pen, 0xd9b27c, 0.01, -0.016, 0.026, 0.02);
    for (const side of [-1, 1]) drawOval(pen, 0x1c0f0a, 0.01 + side * 0.022, 0.012, 0.0065);
    drawOval(pen, 0x1c0f0a, 0.01, -0.008, 0.008, 0.006);
  }
  if (which === 3) {
    pen.fillStyle = css(0x2f6a4c);
    pen.fillRect(-0.085, -0.1, 0.1, 0.115);
    drawLine(pen, "M-.035 -.1 L-.035 .015", 0xe8bf66, 0.014);
    drawBow(pen, -0.035, 0.02, 0.045, 0xd9a848, false);
  }
}

/** A willow basket of split logs, with a hooped handle. */
function drawFirewood(pen: Pen, sharpness: number) {
  const random = seeded(173);
  const { x, y, half } = BASKET;
  drawGround(pen, x, y + 0.02, half * 1.35);
  pen.save();
  pen.translate(x, y);
  drawLine(pen, "M-.2 .24 C-.22 .7 .22 .7 .2 .24", 0x4e3014, 0.034);
  drawLine(pen, "M-.2 .24 C-.22 .7 .22 .7 .2 .24", 0xc99a58, 0.015, 0.85);
  // The logs behind stand up, and the ones in front lie with their cut ends showing.
  for (const [lx, top, lean, wide] of [[-0.1, 0.52, 0.16, 0.045], [0.09, 0.5, -0.2, 0.05], [0, 0.55, -0.03, 0.045]] as const) {
    pen.save();
    pen.translate(lx, 0.2);
    pen.rotate(lean);
    drawForm(pen, new Path2D(`M${-wide} 0 L${wide} 0 L${wide} ${top - 0.2} L${-wide} ${top - 0.2} Z`), 0x6f4a30, [-wide, 0, wide * 2, top - 0.2], random, { strokes: 26, angle: 1.55 });
    pen.translate(0, top - 0.2);
    pen.scale(1, 0.4);
    drawCutEnd(pen, 0, 0, wide, random);
    pen.restore();
  }
  for (const [lx, ly, size] of [[-0.13, 0.32, 0.062], [0.005, 0.31, 0.07], [0.135, 0.325, 0.058], [-0.065, 0.415, 0.055], [0.07, 0.42, 0.06]] as const) {
    shadowed(pen, sharpness, 0.03, 0.005, -0.01, () => drawOval(pen, 0x4a2c1c, lx, ly, size));
    drawCutEnd(pen, lx, ly, size, random);
  }
  drawWicker(pen, sharpness, new Path2D(`M${-half} .29 C${-half - 0.01} .16 -.2 .02 -.17 0 L.17 0 C.2 .02 ${half + 0.01} .16 ${half} .29 Z`), half, 0.29, 8, 13, random);
  pen.restore();
}

/** The sawn end of a log, with its bark and its rings. */
function drawCutEnd(pen: Pen, x: number, y: number, size: number, random: () => number) {
  drawOval(pen, 0x4a2c1c, x, y, size);
  drawOval(pen, 0xd9ab70, x, y, size * 0.86);
  for (const ring of [0.68, 0.5, 0.32, 0.15]) {
    pen.strokeStyle = css(0x8a5830, 0.65);
    pen.lineWidth = size * 0.07;
    pen.beginPath();
    pen.ellipse(x + size * 0.05, y - size * 0.03, size * ring, size * ring * 0.94, 0, 0, Math.PI * 2);
    pen.stroke();
  }
  const split = random() * Math.PI;
  drawLine(pen, `M${x} ${y} l${Math.cos(split) * size * 0.75} ${Math.sin(split) * size * 0.75}`, 0x6a3f20, size * 0.08, 0.7);
}

/** The woven front of a willow basket, with a plaited rim. The basket's foot is at 0. */
function drawWicker(pen: Pen, sharpness: number, bowl: Path2D, half: number, height: number, rows: number, stakes: number, random: () => number) {
  shadowed(pen, sharpness, 0.09, 0.02, -0.02, () => {
    pen.fillStyle = css(0x8a5e2c);
    pen.fill(bowl);
  });
  inside(pen, bowl, () => {
    const across = (half + 0.02) * 2;
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < stakes; i++) {
        const [wx, wy] = [-across / 2 + (i * across) / stakes, 0.012 + (row * height) / rows];
        const over = (row + i) % 2 === 0;
        const tone = mix(0xb98848, over ? 0xffe0a0 : 0x3a2010, between(random, 0.12, 0.42));
        drawLine(pen, `M${wx} ${wy} q.02 ${over ? 0.016 : -0.006} .04 0`, tone, 0.027);
        drawLine(pen, `M${wx} ${wy + 0.008} q.02 ${over ? 0.016 : -0.006} .04 0`, 0xfff0c4, 0.005, over ? 0.45 : 0.1);
      }
    }
    const round = pen.createLinearGradient(-half, 0, half, 0);
    round.addColorStop(0, css(0x24100a, 0.45));
    round.addColorStop(0.35, css(0x24100a, 0));
    round.addColorStop(1, css(0x24100a, 0.6));
    pen.fillStyle = round;
    pen.fillRect(-half - 0.03, 0, half * 2 + 0.06, height + 0.02);
  });
  const plaits = Math.round((half * 2) / 0.0285);
  for (let i = 0; i <= plaits; i++) {
    const wx = -half - 0.005 + i * 0.0285;
    drawLine(pen, `M${wx} ${height - 0.005} l.022 .022`, i % 2 ? 0xdcae68 : 0xa87434, 0.019);
  }
}

/** The lampshade: half its width at the bottom and at the top, and how far they are from its middle. */
const SHADE = { half: 0.35, crown: 0.19, down: 0.25, up: 0.28 };

function drawLamp(pen: Pen, sharpness: number) {
  const { x, y } = FLOOR_LAMP;
  drawGround(pen, x, 1.02, 0.36);
  shadowed(pen, sharpness, 0.12, 0.05, -0.02, () => {
    drawTurned(pen, x, 1.0, y - 1.05, [0.2, 0.17, 0.05, 0.03, 0.02, 0.018, 0.018, 0.018, 0.018, 0.018, 0.018, 0.02, 0.045, 0.022, 0.018, 0.018, 0.04, 0.03, 0.05, 0.016], BRASS);
  });
  // The pull chain, with a bead at its end.
  for (let i = 0; i < 10; i++) drawBead(pen, x + 0.13, y - SHADE.down - 0.02 - i * 0.017, 0.007, 0xe4b654);
  drawBead(pen, x + 0.13, y - SHADE.down - 0.205, 0.019, 0x9a2f35);
  shadowed(pen, sharpness, 0.12, 0.05, -0.04, () => drawShade(pen, [0xf3dcae, 0xd9b67c, 0xa87c48], WINE));
}

/** A pleated shade with braid at both ends, and a beaded fringe. `cloth` is its colours from the bulb outwards. */
function drawShade(pen: Pen, cloth: readonly [number, number, number], fringe: number) {
  const { x, y } = FLOOR_LAMP;
  const { half, crown, down, up } = SHADE;
  pen.save();
  pen.translate(x, y);
  const low = (at: number) => -down - 0.035 * (1 - at * at);
  drawTurned(pen, 0, up - 0.01, 0.1, [0.02, 0.012, 0.028, 0.016, 0.005], BRASS);
  for (let i = -17; i <= 17; i++) {
    const at = i / 17;
    drawLine(pen, `M${at * half * 0.98} ${low(at)} l0 -.07`, i % 2 ? fringe : mix(fringe, 0xffd9a0, 0.35), 0.01);
    drawBead(pen, at * half * 0.98, low(at) - 0.078, 0.0095, i % 2 ? 0xe4b654 : mix(fringe, 0xffffff, 0.25));
  }
  const outline = new Path2D(`M${-half} ${-down} C${-half + 0.09} ${-0.06} ${-crown - 0.02} .08 ${-crown} ${up} Q0 ${up + 0.03} ${crown} ${up} C${crown + 0.02} .08 ${half - 0.09} ${-0.06} ${half} ${-down} Q0 ${-down - 0.07} ${-half} ${-down} Z`);
  const glow = pen.createRadialGradient(-0.03, -0.05, 0, 0, -0.02, 0.42);
  glow.addColorStop(0, css(cloth[0]));
  glow.addColorStop(0.5, css(cloth[1]));
  glow.addColorStop(1, css(cloth[2]));
  pen.fillStyle = glow;
  pen.fill(outline);
  inside(pen, outline, () => {
    for (let i = -14; i <= 14; i++) {
      const at = i / 14;
      const pleat = `M${at * half} ${-down - 0.05} C${at * (half - 0.09)} ${-0.06} ${at * (crown + 0.02)} .08 ${at * crown} ${up + 0.03}`;
      drawLine(pen, pleat, 0x6a3c18, 0.007, 0.28);
      pen.save();
      pen.translate(0.008, 0);
      drawLine(pen, pleat, 0xffffff, 0.005, 0.25);
      pen.restore();
    }
  });
  for (const [path, wide] of [[`M${-half} ${-down} Q0 ${-down - 0.07} ${half} ${-down}`, 0.03], [`M${-crown} ${up} Q0 ${up + 0.03} ${crown} ${up}`, 0.022]] as const) {
    drawLine(pen, path, fringe, wide);
    drawLine(pen, path, 0xf0c870, wide * 0.3);
  }
  pen.restore();
}

/** The lampshade with the light on inside it, to go over the unlit one. */
export function paintLampLight(sharpness: number): Sprite {
  const { x, y } = FLOOR_LAMP;
  return paint({ left: x - 0.4, right: x + 0.4, bottom: y - 0.4, top: y + 0.42 }, sharpness, (pen) => drawShade(pen, [0xfffde8, 0xffe49a, 0xf0a048], 0xc24a3c));
}
