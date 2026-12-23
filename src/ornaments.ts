import { Container, type Sprite } from "pixi.js";
import type { PiecePlan } from "./layout";
import { around, css, mix, paint, type Area, type Pen } from "./paint";
import { between, seeded } from "./random";
import { drawBow, drawHolly } from "./trimmings";

const INK = 0x1c0f14;
const CREAM = 0xfff4dc;
const PALE = 0xeadfc6;
const GOLD = 0xd9a23a;
const RED = 0xb01e26;
/** Ornaments are drawn this many units from the middle to the top, with y pointing down. */
const UNITS = 22;

export interface Ornament {
  shape: Container;
  /** The light that falls on it, which stays the same way up as it turns. */
  light: Sprite | null;
}

/** An ornament with its middle at 0, 0. `index` tells apart ornaments of one kind. */
export function paintOrnament(plan: PiecePlan, index: number, sharpness: number): Ornament {
  const shape = new Container();
  const { kind, radius } = plan;
  if (kind === "bauble" || kind === "reflector") {
    const light = paintGlassLight(radius, sharpness);
    shape.addChild(paintCap(radius, sharpness), paintGlass(plan, index, sharpness), light);
    return { shape, light };
  }
  if (kind === "bell") shape.addChild(paintBell(radius, sharpness));
  else if (kind === "star") shape.addChild(paintStar(radius, sharpness));
  else if (kind === "garland") shape.addChild(index % 2 ? paintPopcorn(radius, index, sharpness) : paintBead(plan, sharpness));
  else {
    const area: Area = { left: -radius * 2, right: radius * 1.6, bottom: -radius * 1.35, top: radius + 0.18 };
    shape.addChild(
      paint(area, sharpness, (pen) => {
        if (kind !== "bird" && kind !== "cane") drawCap(pen, radius);
        pen.scale(radius / UNITS, -radius / UNITS);
        drawings[kind](pen, plan.color, seeded(index + 300));
      }),
    );
  }
  return { shape, light: null };
}

type Drawn = Exclude<PiecePlan["kind"], "bauble" | "reflector" | "bell" | "star" | "garland">;

/** The kinds that are drawn in one piece, in units with y pointing down. */
const drawings: Record<Drawn, (pen: Pen, color: number, random: () => number) => void> = {
  drop(pen, color, random) {
    const glass = new Path2D("M0 -22 C8 -22 9 -13 12 -6 C16 2 9 8 5 11 L0 25 L-5 11 C-9 8 -16 2 -12 -6 C-9 -13 -8 -22 0 -22 Z");
    inside(pen, glass, color, () => {
      const pale = mix(color, CREAM, 0.75);
      for (const [y, thick, tone] of [[-9, 1.6, GOLD], [-4, 4.5, pale], [1.5, 1.6, GOLD]] as const) {
        pen.strokeStyle = css(tone, 0.95);
        pen.lineWidth = thick;
        stroke(pen, `M-18 ${y - 2} Q0 ${y + 5} 18 ${y - 2}`);
      }
      for (let i = 0; i < 5; i++) dot(pen, -9 + i * 4.5, -2.6 + 3 * Math.cos((i - 2) * 0.55), 1.1, RED);
      frost(pen, 8, 25, 60, random);
      sheen(pen, -5, -10, 15);
    });
  },

  /** Cut from tin, and bent, so that each half of a point catches the light differently. */
  spinner(pen, color) {
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const lit = 0.5 + 0.5 * Math.cos((i * Math.PI) / 2 + side * 0.5 - 0.6);
        pen.save();
        pen.rotate((i * Math.PI) / 2);
        const tin = pen.createLinearGradient(0, 0, 0, -23);
        const tone = i % 2 ? mix(color, CREAM, 0.72) : color;
        tin.addColorStop(0, css(mix(tone, INK, 0.45 - lit * 0.3)));
        tin.addColorStop(0.55, css(mix(tone, 0xffffff, lit * 0.45)));
        tin.addColorStop(1, css(mix(tone, INK, 0.25 - lit * 0.2)));
        pen.fillStyle = tin;
        pen.beginPath();
        pen.moveTo(0, -23);
        pen.quadraticCurveTo(side * 3, -10, side * 9, -9);
        pen.lineTo(0, 0);
        pen.closePath();
        pen.fill();
        pen.restore();
      }
    }
    ball(pen, 0, 0, 4.2, GOLD);
  },

  cone(pen, color, random) {
    const outline = new Path2D("M0 -22 C18 -22 16 6 0 24 C-16 6 -18 -22 0 -22 Z");
    inside(pen, outline, mix(color, 0x3c2110, 0.6), () => {
      for (let row = 8; row >= 0; row--) {
        const y = -19 + row * 5;
        for (let i = -3; i <= 3; i++) {
          const x = (i + (row % 2) * 0.5) * 8 * (1 - Math.max(0, row - 4) * 0.09);
          const scale = pen.createLinearGradient(x, y - 4, x, y + 5);
          scale.addColorStop(0, css(mix(color, 0x3c2110, 0.55)));
          scale.addColorStop(0.75, css(mix(color, 0xffd98a, 0.35)));
          scale.addColorStop(1, css(mix(color, 0xfff0c4, 0.7)));
          pen.fillStyle = scale;
          pen.beginPath();
          pen.moveTo(x - 4.6, y - 3);
          pen.quadraticCurveTo(x - 4, y + 4, x, y + 6);
          pen.quadraticCurveTo(x + 4, y + 4, x + 4.6, y - 3);
          pen.fill();
          if (random() < 0.8) {
            pen.strokeStyle = css(0xffffff, 0.85);
            pen.lineWidth = 1.3;
            stroke(pen, `M${x - 2.6} ${y + 4} Q${x} ${y + 6.6} ${x + 2.6} ${y + 4}`);
          }
        }
      }
      form(pen);
    });
  },

  grapes(pen, color, random) {
    for (const [x, y, size] of [[-10, -11, 7.5], [10, -11, 7.5], [0, -14, 7.5], [-13, -2, 6], [13, -2, 6], [-6, -1, 7.5], [7, -1, 7.5], [0, 7, 7.5], [-7, 9, 6], [8, 10, 5.5], [1, 17, 6]] as const) {
      ball(pen, x, y, size, mix(color, 0x9a8cf0, random() * 0.4));
    }
    for (const [angle, tone] of [[2.6, 0x3d7449], [0.5, 0x4f8a50]] as const) {
      pen.save();
      pen.scale(1, -1);
      drawHolly(pen, 0, 20, 17, angle, tone);
      pen.restore();
    }
  },

  lantern(pen, color) {
    const paper = pen.createRadialGradient(-2, 1, 0, 0, 0, 20);
    paper.addColorStop(0, "#fffbe0");
    paper.addColorStop(0.5, "#ffd777");
    paper.addColorStop(1, "#d98a35");
    pen.fillStyle = paper;
    pen.fill(new Path2D("M-13 -14 Q-17 0 -13 15 H13 Q17 0 13 -14 Z"));
    pen.strokeStyle = css(mix(color, INK, 0.2));
    pen.lineWidth = 1.5;
    stroke(pen, "M-13 -14 Q-17 0 -13 15 M-5 -14 Q-6.5 0 -5 15 M5 -14 Q6.5 0 5 15 M13 -14 Q17 0 13 15");
    pen.lineWidth = 0.9;
    stroke(pen, "M-15 -4 Q0 -1 15 -4 M-15 6 Q0 9 15 6");
    for (const x of [-10, 0, 10]) dot(pen, x, 1.5, 1.6, RED);
    inside(pen, new Path2D("M-8 -22 H8 Q10 -16 17 -12 H-17 Q-10 -16 -8 -22 Z"), color, () => sheen(pen, -6, -18, 8));
    inside(pen, new Path2D("M-16 13 H16 L9 23 H-9 Z"), color, () => sheen(pen, -8, 14, 8));
    pen.strokeStyle = css(GOLD);
    pen.lineWidth = 1.2;
    stroke(pen, "M-16.5 -12.4 Q0 -10 16.5 -12.4 M-15.6 13.4 Q0 15.6 15.6 13.4");
  },

  /** Blown glass, with a tail of spun glass, on a clip. */
  bird(pen, color, random) {
    for (let i = 0; i < 46; i++) {
      pen.strokeStyle = css([0xffffff, 0xcfdbe8, 0xf3e3c0][i % 3]!, between(random, 0.45, 0.95));
      pen.lineWidth = between(random, 0.35, 0.8);
      const end = between(random, -19, 7);
      stroke(pen, `M-11 ${-3 + between(random, -2, 2)} Q-24 ${end * 0.35 - 3} ${between(random, -42, -33)} ${end}`);
    }
    pen.strokeStyle = css(0xb98a2e);
    pen.lineWidth = 2.4;
    stroke(pen, "M2 8 V18 M-7 20 Q2 17 12 20");
    const pale = mix(color, CREAM, 0.72);
    inside(pen, new Path2D("M-16 -4 Q-6 -20 8 -17 Q14 -28 23 -19 Q26 -14 22 -9 Q19 10 2 10 Q-9 10 -16 -4 Z"), color, () => {
      const breast = pen.createRadialGradient(17, 2, 0, 17, 2, 16);
      breast.addColorStop(0, css(CREAM, 0.95));
      breast.addColorStop(1, css(CREAM, 0));
      pen.fillStyle = breast;
      pen.fillRect(-20, -30, 50, 45);
      for (let i = 0; i < 4; i++) {
        pen.strokeStyle = css(i % 2 ? pale : GOLD, 0.95);
        pen.lineWidth = 1.7;
        stroke(pen, `M${8 - i} ${-6 + i * 2.6} Q${-2 - i} ${1 + i * 2.2} ${-13 + i * 2} ${-6 + i * 2.4}`);
      }
      sheen(pen, 13, -19, 7);
      sheen(pen, -1, -13, 8);
    });
    pen.fillStyle = css(GOLD);
    pen.fill(new Path2D("M23.4 -18.5 L32 -15.4 L23.6 -12.4 Z"));
    dot(pen, 17.5, -17, 2.1, INK);
    dot(pen, 16.9, -17.7, 0.7, 0xffffff);
  },

  santa(pen, color, random) {
    const face = pen.createRadialGradient(-3, -2, 1, 0, 1, 15);
    face.addColorStop(0, "#ffe0c8");
    face.addColorStop(0.7, "#f3b697");
    face.addColorStop(1, "#c97f66");
    pen.fillStyle = face;
    pen.fill(new Path2D("M-13 1 A13 13 0 1 0 13 1 A13 13 0 1 0 -13 1 Z"));
    for (const x of [-7.4, 7.4]) {
      const cheek = pen.createRadialGradient(x, 4, 0, x, 4, 5.4);
      cheek.addColorStop(0, css(0xe2443f, 0.8));
      cheek.addColorStop(1, css(0xe2443f, 0));
      pen.fillStyle = cheek;
      pen.fillRect(-14, -3, 28, 14);
    }
    // Eyes creased with laughing, under white brows.
    pen.strokeStyle = css(0x3a201c);
    pen.lineWidth = 1.5;
    stroke(pen, "M-7.4 1.2 Q-5 -2 -2.6 1 M2.6 1 Q5 -2 7.4 1.2");
    pen.strokeStyle = "#ffffff";
    pen.lineWidth = 2.1;
    stroke(pen, "M-8.6 -2.2 Q-5.4 -5 -2.4 -3 M2.4 -3 Q5.4 -5 8.6 -2.2");

    const beard = new Path2D("M-14 1 Q-18 18 -8 23 Q0 28 8 23 Q18 18 14 1 Q9 8 5 7 Q0 4.5 -5 7 Q-9 8 -14 1 Z");
    inside(pen, beard, 0xf3efec, () => {
      for (let i = 0; i < 46; i++) {
        const [x, y] = [between(random, -14, 14), between(random, 7, 24)];
        pen.strokeStyle = css(random() < 0.55 ? 0xffffff : 0xb9b2c0, 0.8);
        pen.lineWidth = 0.9;
        stroke(pen, `M${x} ${y} q${-x * 0.14 + 1.5} 3 ${-x * 0.1 - 1} 5`);
      }
    });
    pen.fillStyle = "#8c1f23";
    pen.fill(new Path2D("M-3.4 11.6 Q0 14.6 3.4 11.6 Q0 12.8 -3.4 11.6 Z"));
    pen.fillStyle = "#ffffff";
    pen.fill(new Path2D("M0 8 Q-5 6 -10 11.4 Q-4.5 13.4 0 10 Q4.5 13.4 10 11.4 Q5 6 0 8 Z"));
    ball(pen, 0, 5.4, 2.7, 0xe0604e);

    inside(pen, new Path2D("M-14 -6 Q-11 -23 2 -24 Q12 -22 14 -6 Z"), color, () => {
      pen.strokeStyle = css(mix(color, INK, 0.45), 0.8);
      pen.lineWidth = 1.2;
      stroke(pen, "M-2 -22 Q-7 -14 -6 -6 M6 -21 Q8 -14 6 -7");
      sheen(pen, -5, -16, 8);
    });
    for (let i = 0; i < 13; i++) ball(pen, -15 + i * 2.5, -6.6 + 1.6 * Math.cos((i - 6) * 0.35) - 1 + between(random, -0.6, 0.6), 3.1, 0xf6f1ee, 0.35);
  },

  /** A twist of tin, whose turns catch the light one after the other. */
  icicle(pen) {
    const turns = 11;
    for (let i = 0; i < turns; i++) {
      const y = -25 + i * 4.5;
      const wide = 6 * (1 - i / (turns + 2.5));
      const [a, b] = i % 2 ? [-wide, wide] : [wide, -wide];
      const tin = pen.createLinearGradient(a, 0, b, 0);
      tin.addColorStop(0, i % 2 ? "#ffffff" : "#5f6b7a");
      tin.addColorStop(0.5, "#cdd6e0");
      tin.addColorStop(1, i % 2 ? "#5f6b7a" : "#ffffff");
      pen.fillStyle = tin;
      pen.beginPath();
      pen.moveTo(a, y);
      pen.quadraticCurveTo(0, y + 1, b * 0.95, y + 4.5);
      pen.quadraticCurveTo(b * 1.1, y + 7, b * 0.6, y + 7.4);
      pen.quadraticCurveTo(0, y + 5.4, a, y);
      pen.fill();
    }
  },

  cane(pen, color) {
    const stick = "M9 23 V-10 Q9 -22 -2 -22 Q-12 -22 -12 -11";
    pen.strokeStyle = css(CREAM);
    pen.lineWidth = 8;
    stroke(pen, stick);
    pen.save();
    pen.globalCompositeOperation = "source-atop";
    pen.strokeStyle = css(color);
    pen.lineWidth = 4;
    stroke(pen, "M3 24 L15 18 M3 15 L15 9 M3 6 L15 0 M3 -3 L15 -9 M2 -12 L15 -20 M-3 -16 L0 -28 M-7 -15 L-14 -26 M-6 -10 L-18 -14");
    pen.lineWidth = 1;
    stroke(pen, "M3 19.5 L15 13.5 M3 10.5 L15 4.5 M3 1.5 L15 -4.5 M3 -7.5 L15 -13.5");
    pen.strokeStyle = css(INK, 0.3);
    pen.lineWidth = 3.4;
    pen.translate(2.6, 1);
    stroke(pen, stick);
    pen.restore();
    pen.strokeStyle = css(0xffffff, 0.85);
    pen.lineWidth = 1.1;
    pen.save();
    pen.translate(-1.8, -0.8);
    stroke(pen, stick);
    pen.restore();
    pen.save();
    pen.scale(1, -1);
    drawBow(pen, 9, -3, 9, 0x2f7a48);
    pen.restore();
  },

  pickle(pen, color, random) {
    inside(pen, new Path2D("M0 -22 C12 -22 12 -6 9 4 C8 16 4 23 -3 23 C-11 22 -10 9 -9 0 C-10 -14 -9 -22 0 -22 Z"), color, () => {
      pen.strokeStyle = css(mix(color, CREAM, 0.45), 0.5);
      pen.lineWidth = 1.6;
      stroke(pen, "M-3 -20 Q-6 0 -5 21 M4 -20 Q6 -4 2 20");
      form(pen);
      for (let i = 0; i < 20; i++) {
        const [x, y] = [between(random, -8, 9), between(random, -19, 20)];
        dot(pen, x + 0.5, y + 0.7, 1.7, mix(color, INK, 0.6));
        dot(pen, x, y, 1.3, mix(color, CREAM, 0.4));
      }
      sheen(pen, -4, -13, 6);
    });
  },
};

function stroke(pen: Pen, path: string) {
  pen.stroke(new Path2D(path));
}

function dot(pen: Pen, x: number, y: number, size: number, color: number) {
  pen.fillStyle = css(color);
  pen.beginPath();
  pen.arc(x, y, size, 0, Math.PI * 2);
  pen.fill();
}

/** Fills an outline, draws in it, and shades it as something round. */
function inside(pen: Pen, outline: Path2D, color: number, draw: () => void) {
  pen.save();
  pen.fillStyle = css(color);
  pen.fill(outline);
  pen.clip(outline);
  draw();
  form(pen);
  pen.restore();
}

/** The shading of something round, lit from the upper left, with a cool light on its right edge. */
function form(pen: Pen) {
  const shade = pen.createLinearGradient(-15, -9, 16, 8);
  shade.addColorStop(0, css(INK, 0.22));
  shade.addColorStop(0.25, css(INK, 0));
  shade.addColorStop(0.55, css(INK, 0.1));
  shade.addColorStop(0.88, css(INK, 0.5));
  shade.addColorStop(1, css(0x7fa3c8, 0.5));
  pen.fillStyle = shade;
  pen.fillRect(-45, -32, 90, 64);
}

/** A soft shine with a hard glint in it. */
function sheen(pen: Pen, x: number, y: number, size: number) {
  const soft = pen.createRadialGradient(x, y, 0, x, y, size);
  soft.addColorStop(0, css(0xfff3d2, 0.75));
  soft.addColorStop(1, css(0xffe2a8, 0));
  pen.fillStyle = soft;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
  pen.fillStyle = css(0xffffff, 0.92);
  pen.beginPath();
  pen.ellipse(x, y, size * 0.2, size * 0.1, -0.7, 0, Math.PI * 2);
  pen.fill();
}

/** A sprinkling of glitter between two heights. */
function frost(pen: Pen, from: number, to: number, count: number, random: () => number) {
  for (let i = 0; i < count; i++) {
    pen.fillStyle = css(CREAM, between(random, 0.35, 0.9));
    pen.beginPath();
    pen.arc(between(random, -14, 14), between(random, from, to), between(random, 0.3, 0.9), 0, Math.PI * 2);
    pen.fill();
  }
}

/** A small round thing, in units. `shine` is how glossy it is. */
function ball(pen: Pen, x: number, y: number, size: number, color: number, shine = 0.85) {
  const round = pen.createRadialGradient(x - size * 0.35, y - size * 0.4, 0, x, y, size);
  round.addColorStop(0, css(mix(color, 0xffffff, shine)));
  round.addColorStop(0.32, css(mix(color, 0xffffff, shine * 0.25)));
  round.addColorStop(0.75, css(mix(color, INK, 0.18)));
  round.addColorStop(1, css(mix(color, INK, 0.5)));
  pen.fillStyle = round;
  pen.beginPath();
  pen.arc(x, y, size, 0, Math.PI * 2);
  pen.fill();
}

function wireHook(pen: Pen, from: number) {
  pen.strokeStyle = css(0xe7d3a0);
  pen.lineWidth = 0.014;
  pen.beginPath();
  pen.moveTo(0, from);
  pen.lineTo(0, from + 0.05);
  pen.arc(0.028, from + 0.055, 0.028, Math.PI, 0.3, true);
  pen.stroke();
}

/** The metal cap of a glass ornament, and its hook. */
function drawCap(pen: Pen, r: number) {
  wireHook(pen, r + 0.03);
  const metal = pen.createLinearGradient(-0.045, 0, 0.045, 0);
  metal.addColorStop(0, css(0x8a5f1e));
  metal.addColorStop(0.35, css(0xffe6a0));
  metal.addColorStop(0.6, css(GOLD));
  metal.addColorStop(1, css(0x6b4414));
  pen.fillStyle = metal;
  pen.fillRect(-0.042, r - 0.04, 0.084, 0.08);
  pen.strokeStyle = css(INK, 0.35);
  pen.lineWidth = 0.007;
  pen.beginPath();
  for (let x = -0.026; x < 0.036; x += 0.0135) {
    pen.moveTo(x, r - 0.01);
    pen.lineTo(x, r + 0.036);
  }
  pen.stroke();
}

const paintCap = (r: number, sharpness: number): Sprite =>
  paint({ left: -r, right: r, bottom: r * 0.7, top: r + 0.16 }, sharpness, (pen) => drawCap(pen, r));

/** The glass of a ball: its colour, and its pattern. */
function paintGlass({ kind, radius: r, color }: PiecePlan, index: number, sharpness: number): Sprite {
  const random = seeded(index + 40);
  const accent = color === PALE ? RED : mix(color, CREAM, 0.75);
  return paint(around(r * 1.02), sharpness, (pen) => {
    pen.beginPath();
    pen.arc(0, 0, r, 0, Math.PI * 2);
    pen.fillStyle = css(color);
    pen.fill();
    pen.clip();
    if (kind === "reflector") return drawHollow(pen, r, color, accent);
    const band = (y: number, height: number, tone: number) => {
      pen.strokeStyle = css(tone, 0.93);
      pen.lineWidth = height * r;
      pen.beginPath();
      pen.ellipse(0, y * r + r * 0.22, r * 1.05, r * 0.3, 0, Math.PI, Math.PI * 2);
      pen.stroke();
    };
    const patterns = [
      () => {
        band(0.18, 0.13, accent);
        band(-0.02, 0.06, GOLD);
        band(-0.22, 0.13, accent);
      },
      () => {
        // A frosting of snow, thick at the top.
        for (let i = 0; i < 260; i++) {
          pen.fillStyle = css(CREAM, between(random, 0.35, 0.9));
          pen.beginPath();
          pen.arc(between(random, -r, r), r * (1 - random() ** 2.2 * 1.5), r * between(random, 0.015, 0.05), 0, Math.PI * 2);
          pen.fill();
        }
      },
      () => {
        for (const x of [-0.52, 0, 0.52]) {
          pen.strokeStyle = css(accent, 0.92);
          pen.lineWidth = r * 0.055;
          pen.beginPath();
          for (let i = 0; i < 3; i++) {
            const angle = (i * Math.PI) / 3 + Math.PI / 6;
            const [ax, ay] = [Math.cos(angle) * r * 0.21 * (1 - Math.abs(x) * 0.5), Math.sin(angle) * r * 0.21];
            pen.moveTo(x * r - ax, -r * 0.02 - ay);
            pen.lineTo(x * r + ax, -r * 0.02 + ay);
          }
          pen.stroke();
        }
        band(0.38, 0.06, GOLD);
        band(-0.46, 0.06, GOLD);
      },
      () => {
        // Zigzags between two bands.
        pen.strokeStyle = css(accent, 0.93);
        pen.lineWidth = r * 0.1;
        pen.beginPath();
        for (let i = 0; i <= 10; i++) {
          const x = -1 + i * 0.2;
          pen.lineTo(x * r, r * ((i % 2 ? 0.16 : -0.14) - 0.09 * Math.sqrt(Math.max(0, 1 - x * x))));
        }
        pen.stroke();
        band(0.42, 0.09, accent);
        band(-0.42, 0.09, accent);
      },
    ];
    patterns[index % patterns.length]!();
  });
}

/** A fluted hollow pressed into the glass, in rings of silver, gold, and colour. */
function drawHollow(pen: Pen, r: number, color: number, accent: number) {
  const rings = [
    { size: 0.74, rays: 24, tones: [mix(0xe8edf2, accent, 0.2), 0x8d99a8] },
    { size: 0.55, rays: 18, tones: [0xffd873, 0xb87a1e] },
    { size: 0.36, rays: 12, tones: [0xf27a92, 0xa62345] },
  ] as const;
  for (const { size, rays, tones } of rings) {
    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2;
      const wide = (Math.PI * 2) / rays;
      const lit = 0.5 - 0.5 * Math.cos(angle - 2.3);
      pen.fillStyle = css(mix(i % 2 ? tones[0] : tones[1], i % 2 ? 0xffffff : INK, i % 2 ? lit * 0.5 : 0.4 - lit * 0.35));
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(Math.cos(angle) * r * size, Math.sin(angle) * r * size);
      pen.quadraticCurveTo(Math.cos(angle + wide / 2) * r * size * 1.12, Math.sin(angle + wide / 2) * r * size * 1.12, Math.cos(angle + wide) * r * size, Math.sin(angle + wide) * r * size);
      pen.fill();
    }
  }
  const heart = pen.createRadialGradient(0, 0, 0, 0, 0, r * 0.2);
  heart.addColorStop(0, css(0xfffbe6));
  heart.addColorStop(0.5, css(0xffe08a, 0.9));
  heart.addColorStop(1, css(color, 0));
  pen.fillStyle = heart;
  pen.fillRect(-r, -r, r * 2, r * 2);
}

/** Lamplight from the upper left, the blue of the window on the right, and shade between. */
function paintGlassLight(r: number, sharpness: number): Sprite {
  return paint(around(r * 1.02), sharpness, (pen) => {
    pen.beginPath();
    pen.arc(0, 0, r, 0, Math.PI * 2);
    pen.clip();
    const fill = (gradient: CanvasGradient, ...stops: [number, string][]) => {
      for (const [at, color] of stops) gradient.addColorStop(at, color);
      pen.fillStyle = gradient;
      pen.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
    };
    fill(pen.createRadialGradient(-r * 0.3, r * 0.35, r * 0.1, -r * 0.1, r * 0.1, r * 1.15), [0, css(INK, 0)], [0.5, css(INK, 0.06)], [0.8, css(INK, 0.36)], [1, css(INK, 0.66)]);
    fill(pen.createRadialGradient(-r * 0.36, r * 0.4, 0, -r * 0.36, r * 0.4, r * 0.85), [0, css(0xffe9bd, 0.55)], [0.45, css(0xffd38a, 0.18)], [1, css(0xffd38a, 0)]);
    fill(pen.createRadialGradient(-r * 0.25, r * 0.15, r * 0.88, -r * 0.2, r * 0.12, r * 1.24), [0, css(0x9cc4ea, 0)], [0.6, css(0x9cc4ea, 0.5)], [1, css(0x9cc4ea, 0.1)]);
    fill(pen.createRadialGradient(r * 0.05, -r * 0.62, 0, r * 0.05, -r * 0.62, r * 0.5), [0, css(0xffb866, 0.3)], [1, css(0xffb866, 0)]);

    // The bright shape of a window, curved with the glass.
    pen.save();
    pen.translate(-r * 0.4, r * 0.44);
    pen.rotate(0.62);
    pen.fillStyle = css(0xffffff, 0.92);
    for (const [x, y] of [[-1, -1], [0.12, -1], [-1, 0.14], [0.12, 0.14]] as const) {
      pen.beginPath();
      pen.roundRect(x * r * 0.17, y * r * 0.13, r * 0.15, r * 0.11, r * 0.03);
      pen.fill();
    }
    pen.restore();
    pen.fillStyle = css(0xffffff, 0.75);
    pen.beginPath();
    pen.ellipse(r * 0.5, -r * 0.42, r * 0.07, r * 0.035, 0.8, 0, Math.PI * 2);
    pen.fill();
  });
}

function paintBell(r: number, sharpness: number): Sprite {
  return paint({ left: -r * 1.6, right: r * 1.6, bottom: -r * 1.5, top: r + 0.24 }, sharpness, (pen) => {
    wireHook(pen, r + 0.02);
    const brass = (...colors: number[]) => {
      const gradient = pen.createLinearGradient(-r * 1.1, 0, r * 1.1, 0);
      colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), css(color)));
      return gradient;
    };
    pen.fillStyle = brass(0x4a2c10, 0xc98f35, 0x5a3614);
    pen.beginPath();
    pen.arc(0, -r * 1.08, r * 0.2, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = brass(0x7a4d17, 0xd9a23a, 0xfff0b8, 0xe0a93c, 0xa86f22, 0x5c3813, 0x8a96a0);
    pen.beginPath();
    pen.moveTo(-r * 1.12, -r);
    pen.bezierCurveTo(-r * 0.72, -r * 0.62, -r * 0.78, r * 0.75, 0, r * 0.88);
    pen.bezierCurveTo(r * 0.78, r * 0.75, r * 0.72, -r * 0.62, r * 1.12, -r);
    pen.quadraticCurveTo(0, -r * 1.24, -r * 1.12, -r);
    pen.fill();
    pen.strokeStyle = css(0x5c3813, 0.7);
    pen.lineWidth = r * 0.05;
    for (const [y, wide] of [[-0.66, 0.82], [-0.55, 0.77], [0.42, 0.5]] as const) {
      pen.beginPath();
      pen.moveTo(-r * wide, r * y);
      pen.quadraticCurveTo(0, r * (y - 0.14), r * wide, r * y);
      pen.stroke();
    }
    pen.strokeStyle = css(0xfff3c4, 0.85);
    pen.beginPath();
    pen.moveTo(-r * 1.06, -r * 0.98);
    pen.quadraticCurveTo(0, -r * 1.2, r * 0.7, -r * 1.08);
    pen.stroke();
    drawBow(pen, 0, r * 0.92, r * 0.85, 0xc22a33);
  });
}

/** A star of beaten gold, with a ridge down each point. */
function paintStar(r: number, sharpness: number): Sprite {
  return paint(around(r * 1.4), sharpness, (pen) => {
    const point = (i: number) => {
      const angle = Math.PI / 2 + (i * Math.PI) / 5;
      const far = i % 2 ? r * 0.52 : r * 1.25;
      return [Math.cos(angle) * far, Math.sin(angle) * far] as const;
    };
    for (let i = 0; i < 10; i++) {
      const [ax, ay] = point(i);
      const [bx, by] = point(i + 1);
      const middle = Math.atan2(ay + by, ax + bx);
      const bright = 0.5 + 0.5 * Math.cos(middle - 2.3 + (i % 2 ? 0.7 : -0.7));
      const gradient = pen.createLinearGradient(0, 0, ax + bx, ay + by);
      gradient.addColorStop(0, css(mix(0xc07d1c, 0xfff3bf, bright)));
      gradient.addColorStop(1, css(mix(0x8c5312, 0xffcf57, bright)));
      pen.fillStyle = gradient;
      pen.strokeStyle = gradient;
      pen.lineWidth = 0.004;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(ax, ay);
      pen.lineTo(bx, by);
      pen.closePath();
      pen.fill();
      pen.stroke();
    }
    const glint = pen.createRadialGradient(0, 0, 0, 0, 0, r * 0.4);
    glint.addColorStop(0, css(0xfff6d0, 0.5));
    glint.addColorStop(1, css(0xfff0b0, 0));
    pen.fillStyle = glint;
    pen.fillRect(-r, -r, r * 2, r * 2);
  });
}

function paintBead({ radius, color }: PiecePlan, sharpness: number): Sprite {
  return paint(around(radius * 1.05), sharpness, (pen) => {
    pen.scale(radius / UNITS, -radius / UNITS);
    ball(pen, 0, 0, UNITS, color);
  });
}

function paintPopcorn(radius: number, index: number, sharpness: number): Sprite {
  const random = seeded(index + 90);
  return paint(around(radius * 1.4), sharpness, (pen) => {
    pen.scale(radius / UNITS, -radius / UNITS);
    dot(pen, 0, 0, 15, 0xe2c48c);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + between(random, -0.3, 0.3);
      const out = i % 2 ? 12 : 9;
      ball(pen, Math.cos(angle) * out, Math.sin(angle) * out, between(random, 8, 12.5), 0xf7ead0, 0.8);
    }
    dot(pen, 2, 3, 2.6, 0xb98236);
  });
}

/** How far the middle of a bulb's glass is below its wire. */
export const BULB_DROP = 0.09;

/** A tree light, hanging from its wire at 0, 0. */
export function paintBulb(color: number, lit: boolean, sharpness: number): Sprite {
  return paint({ left: -0.08, right: 0.08, bottom: -0.21, top: 0.05 }, sharpness, (pen) => {
    pen.fillStyle = css(0x1c3626);
    pen.beginPath();
    pen.roundRect(-0.027, -0.035, 0.054, 0.065, 0.008);
    pen.fill();
    pen.strokeStyle = css(0x4f7a5c, 0.8);
    pen.lineWidth = 0.006;
    for (const y of [-0.005, 0.012]) {
      pen.beginPath();
      pen.moveTo(-0.025, y);
      pen.lineTo(0.025, y);
      pen.stroke();
    }
    const glass = pen.createRadialGradient(-0.008, -0.085, 0, 0, -0.09, 0.095);
    const stops = lit
      ? [mix(color, 0xfffdf0, 0.85), mix(color, 0xffffff, 0.22), color]
      : [mix(color, 0x8d8a86, 0.45), mix(color, 0x38323a, 0.55), mix(color, INK, 0.72)];
    stops.forEach((stop, i) => glass.addColorStop([0, 0.38, 1][i]!, css(stop)));
    pen.fillStyle = glass;
    pen.beginPath();
    pen.moveTo(0, -0.195);
    pen.bezierCurveTo(0.02, -0.16, 0.062, -0.115, 0.03, -0.03);
    pen.lineTo(-0.03, -0.03);
    pen.bezierCurveTo(-0.062, -0.115, -0.02, -0.16, 0, -0.195);
    pen.fill();
    pen.strokeStyle = css(0xffffff, lit ? 0.9 : 0.55);
    pen.lineWidth = 0.008;
    pen.beginPath();
    pen.moveTo(-0.022, -0.06);
    pen.quadraticCurveTo(-0.03, -0.085, -0.02, -0.115);
    pen.stroke();
  });
}
