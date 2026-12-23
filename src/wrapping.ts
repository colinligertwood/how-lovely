import type { Sprite } from "pixi.js";
import type { PresentPlan } from "./layout";
import { css, mix, paint, type Pen } from "./paint";
import { between, seeded } from "./random";
import { drawBerry, drawBow, drawHolly } from "./trimmings";

const INK = 0x1c0f14;
const LEAF = 0x3d7449;

type Paper = (pen: Pen, half: number, high: number, ink: number, random: () => number) => void;

/** The patterns of the papers, over a rectangle about 0, 0 that's `half` wide and `high` high to each side. */
const PAPERS: Paper[] = [
  /** Snowflakes. */
  (pen, half, high, ink, random) => {
    pen.strokeStyle = css(ink, 0.85);
    scatter(half, high, 0.2, random, (x, y) => {
      const size = between(random, 0.035, 0.06);
      pen.lineWidth = 0.009;
      pen.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 + 0.26;
        const [ax, ay] = [Math.cos(angle) * size, Math.sin(angle) * size];
        pen.moveTo(x, y);
        pen.lineTo(x + ax, y + ay);
        for (const lean of [-0.6, 0.6]) {
          pen.moveTo(x + ax * 0.6, y + ay * 0.6);
          pen.lineTo(x + ax * 0.6 + Math.cos(angle + lean) * size * 0.35, y + ay * 0.6 + Math.sin(angle + lean) * size * 0.35);
        }
      }
      pen.stroke();
    });
  },
  /** Sprigs of holly. */
  (pen, half, high, _, random) =>
    scatter(half, high, 0.24, random, (x, y) => {
      const angle = between(random, 0, Math.PI);
      drawHolly(pen, x, y, 0.085, angle, LEAF);
      drawHolly(pen, x, y, 0.085, angle + 2.3, mix(LEAF, INK, 0.2));
      drawBerry(pen, x, y, 0.016);
      drawBerry(pen, x + 0.02, y + 0.018, 0.014);
    }),
  /** Candy stripes. */
  (pen, half, high, ink) => {
    for (let x = -half - high * 2; x < half + high * 2; x += 0.15) {
      for (const [at, wide] of [[0, 0.045], [0.06, 0.012]] as const) {
        pen.strokeStyle = css(ink, 0.8);
        pen.lineWidth = wide;
        pen.beginPath();
        pen.moveTo(x + at, -high);
        pen.lineTo(x + at + high * 1.4, high);
        pen.stroke();
      }
    }
  },
  /** Stars. */
  (pen, half, high, ink, random) =>
    scatter(half, high, 0.17, random, (x, y) => {
      const size = between(random, 0.022, 0.045);
      pen.fillStyle = css(ink, 0.9);
      pen.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = Math.PI / 2 + (i * Math.PI) / 5;
        pen.lineTo(x + Math.cos(angle) * size * (i % 2 ? 0.42 : 1), y + Math.sin(angle) * size * (i % 2 ? 0.42 : 1));
      }
      pen.fill();
    }),
  /** Plaid. */
  (pen, half, high, ink) => {
    const bands = [[0, 0.07, 0.3], [0.11, 0.014, 0.8], [-0.075, 0.008, 0.7]] as const;
    for (const [at, wide, alpha] of bands) {
      pen.fillStyle = css(ink, alpha);
      for (let x = -half + 0.05; x < half; x += 0.24) pen.fillRect(x + at, -high, wide, high * 2);
      for (let y = -high + 0.05; y < high; y += 0.24) pen.fillRect(-half, y + at, half * 2, wide);
    }
  },
  /** Dots. */
  (pen, half, high, ink) => {
    pen.fillStyle = css(ink, 0.85);
    for (let row = 0; row * 0.09 < high * 2; row++) {
      for (let x = -half + (row % 2) * 0.05; x < half + 0.05; x += 0.1) {
        pen.beginPath();
        pen.arc(x, -high + row * 0.09, 0.016, 0, Math.PI * 2);
        pen.fill();
      }
    }
  },
];

/** Calls `draw` at places all over a rectangle, about `gap` apart. */
function scatter(half: number, high: number, gap: number, random: () => number, draw: (x: number, y: number) => void) {
  for (let row = 0; row * gap * 0.8 < high * 2 + gap; row++) {
    for (let x = -half + (row % 2) * gap * 0.5; x < half + gap; x += gap) {
      draw(x + between(random, -0.15, 0.15) * gap, -high + row * gap * 0.8 + between(random, -0.15, 0.15) * gap);
    }
  }
}

/** A wrapped present, with its middle at 0, 0. */
export function paintPresent(plan: PresentPlan, index: number, sharpness: number): Sprite {
  const [half, high] = [plan.width / 2, plan.height / 2];
  const area = { left: -half - 0.35, right: half + 0.42, bottom: -high - 0.25, top: high + 0.36 };
  return paint(area, sharpness, (pen) => {
    const random = seeded(index + 500);
    const shadow = (draw: () => void) => {
      pen.save();
      pen.shadowColor = "rgba(30, 12, 12, 0.55)";
      pen.shadowBlur = 0.1 * sharpness;
      pen.shadowOffsetX = 0.03 * sharpness;
      pen.shadowOffsetY = 0.03 * sharpness;
      draw();
      pen.restore();
    };
    if (plan.shape === "stick") return drawStick(pen, plan, half, high, shadow);

    const round = plan.shape === "hatbox";
    const side = round ? half * 0.94 : half;
    const outline = new Path2D();
    outline.roundRect(-side, -high, side * 2, high * 2, 0.018);
    shadow(() => {
      pen.fillStyle = css(plan.color);
      pen.fill(outline);
    });
    pen.save();
    pen.clip(outline);
    PAPERS[index % PAPERS.length]!(pen, side, high, plan.ribbon, random);
    shade(pen, side, high, round);
    if (!round) creases(pen, side, high, random);
    satin(pen, -0.05, -high, 0.1, high * 2, plan.ribbon);
    if (!round && plan.height > 0.4) satin(pen, -side, -0.045, side * 2, 0.09, plan.ribbon);
    pen.restore();

    if (round) {
      // The lid, a little wider than the box.
      const lid = new Path2D();
      lid.roundRect(-half, high - 0.13, half * 2, 0.13, 0.025);
      shadow(() => {
        pen.fillStyle = css(plan.ribbon);
        pen.fill(lid);
      });
      pen.save();
      pen.clip(lid);
      shade(pen, half, high, true);
      satin(pen, -0.05, high - 0.13, 0.1, 0.13, plan.color);
      pen.restore();
    }
    shadow(() => drawBow(pen, 0, high + 0.015, Math.min(0.24, half * 0.75), round ? plan.color : plan.ribbon));
    if (index % 3 === 0) drawTag(pen, side * 0.42, high * 0.45);
  });
}

/** Light from the upper left, and shade along the bottom and the right. */
function shade(pen: Pen, half: number, high: number, round: boolean) {
  const across = pen.createLinearGradient(-half, 0, half, 0);
  const stops: [number, number, number][] = round
    ? [[0, INK, 0.35], [0.3, 0xfff0d0, 0.32], [0.6, INK, 0.05], [1, INK, 0.6]]
    : [[0, 0xfff0d0, 0.2], [0.5, INK, 0], [1, INK, 0.3]];
  for (const [at, color, alpha] of stops) across.addColorStop(at, css(color, alpha));
  pen.fillStyle = across;
  pen.fillRect(-half, -high, half * 2, high * 2);
  const down = pen.createLinearGradient(0, high, 0, -high);
  down.addColorStop(0, css(0xfff6df, 0.28));
  down.addColorStop(0.3, css(0xfff6df, 0));
  down.addColorStop(0.7, css(INK, 0.02));
  down.addColorStop(1, css(INK, 0.42));
  pen.fillStyle = down;
  pen.fillRect(-half, -high, half * 2, high * 2);
}

/** Folds in the paper, at the edges and across the corners. */
function creases(pen: Pen, half: number, high: number, random: () => number) {
  for (let i = 0; i < 9; i++) {
    const [sx, sy] = [random() < 0.5 ? -1 : 1, random() < 0.5 ? -1 : 1];
    const [x, y] = [sx * half * between(random, 0.55, 1), sy * high * between(random, 0.6, 1)];
    const [dx, dy] = [between(random, 0.04, 0.16) * -sx, between(random, 0.02, 0.1) * -sy];
    for (const [off, color, alpha] of [[0, INK, 0.22], [0.007, 0xffffff, 0.32]] as const) {
      pen.strokeStyle = css(color, alpha);
      pen.lineWidth = 0.007;
      pen.beginPath();
      pen.moveTo(x, y + off);
      pen.lineTo(x + dx, y + dy + off);
      pen.stroke();
    }
  }
  pen.strokeStyle = css(0xffffff, 0.45);
  pen.lineWidth = 0.014;
  pen.beginPath();
  pen.moveTo(-half, -high);
  pen.lineTo(-half, high);
  pen.lineTo(half, high);
  pen.stroke();
}

/** A band of ribbon, shiny across its width. */
function satin(pen: Pen, x: number, y: number, wide: number, high: number, color: number) {
  const upright = high > wide;
  pen.fillStyle = css(INK, 0.28);
  pen.fillRect(x + (upright ? -0.008 : 0), y - (upright ? 0 : 0.012), wide + (upright ? 0.02 : 0), high + (upright ? 0 : 0.012));
  const shine = upright ? pen.createLinearGradient(x, 0, x + wide, 0) : pen.createLinearGradient(0, y + high, 0, y);
  shine.addColorStop(0, css(mix(color, INK, 0.12)));
  shine.addColorStop(0.3, css(mix(color, 0xffffff, 0.5)));
  shine.addColorStop(0.55, css(color));
  shine.addColorStop(1, css(mix(color, INK, 0.38)));
  pen.fillStyle = shine;
  pen.fillRect(x, y, wide, high);
}

/** A paper tag on a thread, with a line of writing. */
function drawTag(pen: Pen, x: number, y: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(-0.22);
  pen.strokeStyle = css(0x9a7a45);
  pen.lineWidth = 0.007;
  pen.beginPath();
  pen.moveTo(-0.07, 0);
  pen.quadraticCurveTo(-0.12, 0.05, -0.18, 0.05);
  pen.stroke();
  pen.fillStyle = css(INK, 0.3);
  pen.fillRect(-0.08, -0.058, 0.19, 0.1);
  pen.fillStyle = "#fbf1da";
  pen.beginPath();
  for (const [tx, ty] of [[-0.095, 0], [-0.07, 0.048], [0.1, 0.048], [0.1, -0.048], [-0.07, -0.048]] as const) pen.lineTo(tx, ty);
  pen.fill();
  pen.strokeStyle = css(0x5a4a6a, 0.85);
  pen.lineWidth = 0.007;
  pen.beginPath();
  pen.moveTo(-0.045, 0.004);
  for (let i = 0; i < 6; i++) pen.quadraticCurveTo(-0.036 + i * 0.02, i % 2 ? -0.018 : 0.026, -0.026 + i * 0.02, 0.002);
  pen.stroke();
  pen.restore();
}

/** A hockey stick in brown paper and twine, which isn't fooling anyone. */
function drawStick(pen: Pen, { color, ribbon }: PresentPlan, half: number, high: number, shadow: (draw: () => void) => void) {
  const outline = new Path2D();
  const corners = [[-half, high], [half - 0.02, high], [half + 0.24, high + 0.15], [half + 0.29, high + 0.05], [half + 0.03, -high - 0.02], [-half, -high]] as const;
  for (const [x, y] of corners) outline.lineTo(x, y);
  outline.closePath();
  shadow(() => {
    pen.fillStyle = css(color);
    pen.fill(outline);
  });
  pen.save();
  pen.clip(outline);
  const paper = pen.createLinearGradient(0, high, 0, -high);
  paper.addColorStop(0, css(0xffecc4, 0.55));
  paper.addColorStop(0.45, css(0xffecc4, 0));
  paper.addColorStop(1, css(0x3c2110, 0.5));
  pen.fillStyle = paper;
  pen.fillRect(-half, -high - 0.05, half * 2 + 0.4, high * 2 + 0.3);
  const random = seeded(77);
  for (let i = 0; i < 34; i++) {
    const x = between(random, -half, half + 0.2);
    pen.strokeStyle = css(random() < 0.5 ? 0x6d4a28 : 0xfff0cf, 0.4);
    pen.lineWidth = 0.006;
    pen.beginPath();
    pen.moveTo(x, between(random, -0.05, 0.02));
    pen.lineTo(x + between(random, -0.05, 0.05), between(random, 0, 0.1));
    pen.stroke();
  }
  for (let x = -half + 0.12; x < half; x += 0.2) {
    for (const [off, tone] of [[0.007, 0x4a2a18], [0, 0xf0d9a4]] as const) {
      pen.strokeStyle = css(tone);
      pen.lineWidth = 0.012;
      pen.beginPath();
      pen.moveTo(x + off, -high - 0.02);
      pen.lineTo(x + 0.05 + off, high + 0.02);
      pen.stroke();
    }
  }
  pen.restore();
  shadow(() => drawBow(pen, -0.02, high, 0.14, ribbon));
}
