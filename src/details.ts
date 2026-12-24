import type { Sprite } from "pixi.js";
import type { Screen } from "./interior";
import { MOUND } from "./globe";
import { BEAM, BOOKCASE, CANDLES, CARD, CARDS, CARD_STRING, type Card, FLOOR_BACK, GLOBE, HEARTH, MANTEL, RADIO, hasBookcase, windowPlace } from "./layout";
import { around, clamp, css, mix, paint, type Pen } from "./paint";
import { between, seeded } from "./random";
import { drawBead, drawBoard, drawForm, drawKnit, drawLine, drawOval, drawTurned, inside, shadowed } from "./strokes";
import { drawSpray } from "./tree";
import { drawBerry, drawBow, drawHolly } from "./trimmings";

const BRASS = 0xc99537;
const WALNUT = 0x7a4526;
const RED = 0xa8272f;
const GREEN = 0x2f6a4c;
const CREAM = 0xf6ecd2;

/** Wallpaper in soft stripes, with sprigs of holly between them. */
export function drawWallpaper(pen: Pen, { left, right, top }: Screen) {
  const gap = 0.46;
  for (let column = Math.floor(left / gap); column * gap < right; column++) {
    const x = column * gap;
    pen.fillStyle = css(0xc8a268, 0.13);
    pen.fillRect(x - 0.075, FLOOR_BACK, 0.15, top - FLOOR_BACK);
    for (const side of [-0.09, 0.09]) drawLine(pen, `M${x + side} ${FLOOR_BACK} L${x + side} ${top}`, 0xa8443a, 0.007, 0.2);
    pen.save();
    pen.globalAlpha = 0.34;
    for (let y = FLOOR_BACK + 0.34 + (Math.abs(column) % 2) * 0.27; y < top - BEAM; y += 0.54) {
      for (const turn of [0.5, Math.PI / 2, Math.PI - 0.5]) drawHolly(pen, x + gap / 2, y, 0.085, turn, 0x5c7c4c);
      for (const [dx, dy] of [[-0.018, -0.01], [0.018, -0.008], [0, 0.014]] as const) drawOval(pen, 0xb23a34, x + gap / 2 + dx, y + dy, 0.014);
    }
    pen.restore();
  }
}

/** What dresses the walls, the window, the beam, and the mantel for Christmas in the 1940s. */
export function drawDetails(pen: Pen, screen: Screen, sharpness: number) {
  drawCurtains(pen, screen, sharpness);
  drawChains(pen, screen, sharpness);
  drawCards(pen, screen, sharpness);
  if (hasBookcase(screen)) {
    drawBookcase(pen, sharpness);
    drawLandscape(pen, sharpness);
  }
  if (screen.right > 3) {
    drawSled(pen, sharpness);
    drawPegs(pen, sharpness);
    drawSampler(pen, sharpness);
  }
  drawMantel(pen, sharpness);
}

// The window

/** Red velvet curtains with gold braid, tied back on both sides of the window, on a brass rod. */
function drawCurtains(pen: Pen, { top: height }: Screen, sharpness: number) {
  const { left, right, top } = windowPlace(height);
  const rod = top + 0.07;
  shadowed(pen, sharpness, 0.08, 0.02, -0.05, () => {
    drawLine(pen, `M${left - 0.2} ${rod} L${right + 0.2} ${rod}`, 0x7a5118, 0.045);
  });
  drawLine(pen, `M${left - 0.2} ${rod + 0.008} L${right + 0.2} ${rod + 0.008}`, 0xf6d78c, 0.012);
  for (const x of [left - 0.22, right + 0.22]) drawBead(pen, x, rod, 0.05, BRASS);
  for (const side of [-1, 1]) drawCurtain(pen, side, right, rod, sharpness);
}

function drawCurtain(pen: Pen, side: number, right: number, rod: number, sharpness: number) {
  const [tie, hem, folds] = [2.95, 1.32, 6];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  /** Its two sides at a height: it hangs wide from the rod, is drawn in at the tie, and spreads again below. */
  const edges = (y: number) => {
    const outer = right + 0.13;
    if (y > tie) {
      const t = smooth((y - tie) / (rod - tie));
      return [outer, outer - 0.2 - 0.66 * t ** 0.8] as const;
    }
    const t = smooth((tie - y) / (tie - hem));
    return [outer + 0.04 * t, outer - 0.2 - 0.26 * t] as const;
  };
  const outline = new Path2D();
  const steps = 40;
  const at = (i: number) => rod - 0.02 - ((rod - 0.02 - hem) * i) / steps;
  for (let i = 0; i <= steps; i++) outline.lineTo(side * edges(at(i))[0], at(i));
  for (let i = steps; i >= 0; i--) outline.lineTo(side * edges(at(i))[1], at(i));
  outline.closePath();
  shadowed(pen, sharpness, 0.16, 0.04, -0.03, () => {
    pen.fillStyle = css(0x7a1822);
    pen.fill(outline);
  });
  const slices = 54;
  for (let i = 0; i < slices; i++) {
    const t = i / slices;
    const ridge = Math.sin(Math.PI * ((t * folds + 0.2 * Math.sin(t * 9)) % 1) ** 0.85);
    const color = mix(mix(0x3e0a12, 0xa8242e, ridge * 0.9), 0xf08070, clamp((ridge - 0.82) * 2.2) * 0.5);
    pen.fillStyle = css(color);
    pen.beginPath();
    const place = (share: number, y: number) => {
      const [outer, inner] = edges(y);
      return side * (outer + (inner - outer) * share);
    };
    for (let k = 0; k <= steps; k++) pen.lineTo(place(t, at(k)), at(k));
    for (let k = steps; k >= 0; k--) pen.lineTo(place(t + 1.25 / slices, at(k)), at(k));
    pen.fill();
  }
  // Gold braid down the inner edge and along the hem.
  for (const [color, wide] of [[0x7a5118, 0.045], [0xe4b654, 0.026], [0xfff0b8, 0.007]] as const) {
    pen.strokeStyle = css(color);
    pen.lineWidth = wide;
    pen.beginPath();
    for (let i = 0; i <= steps; i++) pen.lineTo(side * (edges(at(i))[1] + 0.02), at(i));
    pen.lineTo(side * edges(hem)[0], hem);
    pen.stroke();
  }
  const [outer, inner] = edges(tie);
  drawLine(pen, `M${side * (inner - 0.02)} ${tie - 0.03} Q${side * (inner + 0.1)} ${tie - 0.1} ${side * (outer + 0.02)} ${tie + 0.05}`, 0x7a5118, 0.06);
  drawLine(pen, `M${side * (inner - 0.02)} ${tie - 0.025} Q${side * (inner + 0.1)} ${tie - 0.095} ${side * (outer + 0.02)} ${tie + 0.055}`, 0xeec166, 0.034);
  const tassel = side * (inner + 0.1);
  drawLine(pen, `M${tassel} ${tie - 0.07} l0 -.1`, 0xd9a848, 0.018);
  drawBead(pen, tassel, tie - 0.19, 0.036, 0xe4b654);
  for (let i = -5; i <= 5; i++) drawLine(pen, `M${tassel + i * 0.005} ${tie - 0.21} l${i * 0.004} -.15`, i % 2 ? 0xf0c870 : 0xa8772c, 0.009);
  for (let i = 0; i < 7; i++) {
    const [out, into] = edges(rod - 0.02);
    const x = side * (out + ((into - out) * (i + 0.5)) / 7);
    drawLine(pen, `M${x} ${rod - 0.045} A.032 .036 0 1 0 ${x + 0.001} ${rod - 0.045}`, 0xe4b654, 0.011);
  }
}

// The beam

/** Chains of coloured paper, looped along under the beam. */
function drawChains(pen: Pen, { left, right, top }: Screen, sharpness: number) {
  const random = seeded(181);
  const papers = [0xc22f35, 0x2f7a50, 0xf3e4b8, 0xd9a03a];
  const [span, droop, hung] = [1.32, 0.2, top - BEAM - 0.03];
  const first = Math.floor((left - HEARTH.x) / span) * span + HEARTH.x - span / 2;
  const height = (x: number) => {
    const t = (((x - first) / span) % 1 + 1) % 1;
    return hung - droop * 4 * t * (1 - t);
  };
  const link = 0.066;
  shadowed(pen, sharpness, 0.05, 0.02, -0.035, () => {
    for (let i = 0; first + i * link < right + 0.1; i++) {
      const x = first + i * link;
      const y = height(x);
      const slope = Math.atan2(height(x + 0.02) - height(x - 0.02), 0.04);
      const color = papers[(i * 3 + Math.floor(i / 7)) % papers.length]!;
      pen.save();
      pen.translate(x, y + between(random, -0.004, 0.004));
      pen.rotate(clamp(slope, -0.9, 0.9));
      const flat = i % 2 === 0;
      pen.lineWidth = flat ? 0.02 : 0.026;
      pen.strokeStyle = css(mix(color, 0x1c0d0a, 0.18));
      pen.beginPath();
      pen.ellipse(0, 0.004, 0.048, flat ? 0.036 : 0.014, 0, 0, Math.PI);
      pen.stroke();
      pen.strokeStyle = css(mix(color, 0xffffff, 0.22));
      pen.beginPath();
      pen.ellipse(0, 0, 0.048, flat ? 0.036 : 0.014, 0, Math.PI, Math.PI * 2);
      pen.stroke();
      pen.restore();
    }
  });
  for (let x = first; x < right + 0.1; x += span) {
    for (const turn of [-2.4, -Math.PI / 2, -0.75]) drawHolly(pen, x, hung + 0.03, 0.17, turn, mix(0x24503a, 0x6a9a5a, random() * 0.6));
    drawBow(pen, x, hung + 0.03, 0.105, 0xc02a34);
  }
}

// The left wall

/** Christmas cards, pegged on strings beside the chimney. */
function drawCards(pen: Pen, { left }: Screen, sharpness: number) {
  const random = seeded(191);
  const { right, span, y, sag } = CARD_STRING;
  for (let start = right; start > left && start > right - span * 1.5; start -= span) {
    drawLine(pen, `M${start} ${y} Q${start - span / 2} ${y - sag} ${start - span} ${y}`, 0x6a4a28, 0.012);
    drawBead(pen, start, y, 0.022, BRASS);
    drawBead(pen, start - span, y, 0.022, BRASS);
  }
  for (const { card, x, y: peg } of CARDS) {
    pen.save();
    pen.translate(x, peg);
    pen.rotate(between(random, -0.06, 0.06));
    drawCard(pen, sharpness, card, random);
    pen.restore();
  }
}

function drawCard(pen: Pen, sharpness: number, card: Card, random: () => number) {
  const { half, high } = CARD;
  const paper = { santa: 0xf0dfb8, cat: 0x35645f, tree: GREEN, snowman: 0x2c3f6e, candles: 0xf6ecd2, bell: RED }[card];
  shadowed(pen, sharpness, 0.06, 0.02, -0.03, () => {
    pen.fillStyle = css(CREAM);
    pen.fillRect(-half, -high, half * 2, high);
  });
  pen.save();
  pen.beginPath();
  pen.rect(-half + 0.014, -high + 0.014, half * 2 - 0.028, high - 0.028);
  pen.clip();
  pen.fillStyle = css(paper);
  pen.fillRect(-half, -high, half * 2, high);
  pen.translate(0, -high / 2);
  if (card === "cat") {
    // A ginger cat with a red bow.
    for (const side of [-1, 1]) {
      pen.fillStyle = css(0xd98a3d);
      pen.fill(new Path2D(`M${side * 0.075} .04 L${side * 0.07} .125 L${side * 0.02} .075 Z`));
      pen.fillStyle = css(0xe8a08a);
      pen.fill(new Path2D(`M${side * 0.066} .055 L${side * 0.063} .102 L${side * 0.036} .076 Z`));
    }
    drawOval(pen, 0xd98a3d, 0, 0.02, 0.084, 0.07);
    drawLine(pen, "M-.02 .085 L-.015 .06 M0 .088 L0 .062 M.02 .085 L.015 .06", 0x9c5520, 0.008);
    for (const side of [-1, 1]) {
      drawOval(pen, 0xffe9c8, side * 0.02, -0.014, 0.026, 0.02);
      drawOval(pen, 0xf0e88a, side * 0.034, 0.03, 0.016, 0.017);
      drawOval(pen, 0x1c1a22, side * 0.034, 0.03, 0.006, 0.014);
      for (const y of [-0.004, -0.018]) drawLine(pen, `M${side * 0.04} ${y} L${side * 0.105} ${y * 1.6 + 0.004}`, 0xfff8ea, 0.003);
    }
    drawOval(pen, 0xc2606a, 0, 0.004, 0.009, 0.006);
    drawBow(pen, 0, -0.085, 0.085, RED);
  } else if (card === "candles") {
    // Three candles and holly.
    for (const [x, y] of [[-0.05, 0.03], [0, 0.07], [0.05, 0.02]] as const) {
      pen.fillStyle = css(RED);
      pen.fillRect(x - 0.015, -0.09, 0.03, y + 0.09);
      drawOval(pen, 0xf2a93a, x, y + 0.03, 0.011, 0.024);
      drawOval(pen, 0xfff3b0, x, y + 0.024, 0.005, 0.012);
    }
    for (const turn of [0.1, 0.9, 2.2, 3.05]) drawHolly(pen, 0, -0.1, 0.12, turn, GREEN);
    for (const x of [-0.02, 0.008, 0.028]) drawBerry(pen, x, -0.1, 0.014);
  } else if (card === "bell") {
    // A bell with a bow.
    pen.fillStyle = css(0xe4b654);
    pen.fill(new Path2D("M-.085 -.08 C-.05 -.05 -.06 .07 0 .07 C.06 .07 .05 -.05 .085 -.08 Z"));
    drawLine(pen, "M-.02 .05 C-.045 .02 -.035 -.03 -.05 -.06", 0xfff3c0, 0.01, 0.8);
    drawOval(pen, 0x9a6a20, 0, -0.095, 0.02);
    drawBow(pen, 0, 0.085, 0.07, GREEN);
  } else if (card === "santa") {
    // Father Christmas.
    drawOval(pen, 0xf0b894, 0, 0.01, 0.052);
    drawOval(pen, 0xffffff, 0, -0.045, 0.068, 0.062);
    drawOval(pen, 0xffffff, 0, 0.055, 0.066, 0.02);
    pen.fillStyle = css(RED);
    pen.fill(new Path2D("M-.056 .065 C-.04 .16 .04 .15 .09 .09 C.06 .1 .055 .09 .056 .065 Z"));
    drawOval(pen, 0xffffff, 0.092, 0.083, 0.018);
    for (const x of [-0.02, 0.02]) drawOval(pen, 0x24120f, x, 0.02, 0.0065);
    for (const x of [-0.032, 0.032]) drawOval(pen, 0xe07a68, x, 0, 0.013);
    drawOval(pen, 0xd9705c, 0, 0.004, 0.011);
    drawLine(pen, "M-.026 -.018 Q0 -.006 .026 -.018", 0xffffff, 0.018);
  } else if (card === "tree") {
    // A little tree with a star.
    pen.fillStyle = css(0x9fcf8a);
    pen.fill(new Path2D("M0 .11 L-.05 .035 L-.025 .035 L-.075 -.04 L-.04 -.04 L-.095 -.11 L.095 -.11 L.04 -.04 L.075 -.04 L.025 .035 L.05 .035 Z"));
    for (const [x, y, color] of [[-0.02, 0.05, 0xe4b654], [0.03, 0.0, RED], [-0.035, -0.02, 0x3b6a94], [0.045, -0.08, 0xe4b654], [-0.03, -0.085, RED]] as const) drawBead(pen, x, y, 0.012, color);
    drawBead(pen, 0, 0.12, 0.018, 0xffe07a);
  } else {
    // A snowman.
    drawOval(pen, 0xe6eef6, 0, -0.18, 0.2, 0.08);
    drawBead(pen, 0, -0.07, 0.062, 0xdfe8f2);
    drawBead(pen, 0, 0.022, 0.042, 0xe8f0f8);
    pen.fillStyle = css(0x1c1a22);
    pen.fillRect(-0.045, 0.052, 0.09, 0.01);
    pen.fillRect(-0.028, 0.06, 0.056, 0.045);
    drawLine(pen, "M-.036 -.014 Q0 -.032 .036 -.014 M.03 -.018 l.018 -.05", RED, 0.016);
    drawLine(pen, "M.004 .018 l.03 -.006", 0xf08a2a, 0.01);
    for (const x of [-0.014, 0.014]) drawOval(pen, 0x1c1a22, x, 0.034, 0.005);
    for (let i = 0; i < 20; i++) drawOval(pen, 0xffffff, between(random, -0.13, 0.13), between(random, -0.05, 0.17), 0.0045);
  }
  pen.restore();
  drawBoardlet(pen, -0.012, -0.04, 0.024, 0.075);
}

/** A clothes-peg. */
function drawBoardlet(pen: Pen, x: number, y: number, width: number, height: number) {
  pen.fillStyle = css(0xdcb478);
  pen.fillRect(x, y, width, height);
  pen.fillStyle = css(0x6a4420, 0.7);
  pen.fillRect(x + width * 0.42, y, width * 0.16, height * 0.7);
}

/** A low bookcase, with a poinsettia and a globe of snow on it. */
function drawBookcase(pen: Pen, sharpness: number) {
  const random = seeded(197);
  const { x, y, width, height } = BOOKCASE;
  shadowed(pen, sharpness, 0.2, 0.05, -0.02, () => {
    pen.fillStyle = css(0x2c160d);
    pen.fillRect(x, y, width, height);
  });
  const covers = [0x7a2a2a, 0x2f4f6a, 0x3f5f42, 0xb08a42, 0x5a3a56, 0x8a5a34, 0x24443f, 0xc2a878, 0x9a3f30];
  for (const shelf of [y + 0.1, y + 0.55, y + 1.0]) {
    let bx = x + 0.08;
    while (bx < x + width - 0.13) {
      const [wide, high] = [between(random, 0.035, 0.075), between(random, 0.25, 0.36)];
      const color = covers[Math.floor(random() * covers.length)]!;
      const lean = random() < 0.1 ? -0.14 : 0;
      pen.save();
      pen.translate(bx, shelf);
      pen.rotate(lean);
      const spine = pen.createLinearGradient(0, 0, wide, 0);
      spine.addColorStop(0, css(mix(color, 0x14080a, 0.35)));
      spine.addColorStop(0.35, css(mix(color, 0xffe8c0, 0.3)));
      spine.addColorStop(1, css(mix(color, 0x14080a, 0.45)));
      pen.fillStyle = spine;
      pen.fillRect(0, 0, wide - 0.004, high);
      pen.fillStyle = css(0xe8c878, 0.85);
      for (const at of [0.12, 0.17, 0.8]) pen.fillRect(0.004, high * at, wide - 0.012, 0.007);
      if (random() < 0.5) pen.fillRect(wide * 0.25, high * 0.45, wide * 0.45, high * 0.2);
      pen.restore();
      bx += wide + (lean ? 0.045 : 0);
    }
    const shade = pen.createLinearGradient(0, shelf + 0.4, 0, shelf + 0.2);
    shade.addColorStop(0, css(0x120808, 0.75));
    shade.addColorStop(1, css(0x120808, 0));
    pen.fillStyle = shade;
    pen.fillRect(x + 0.06, shelf + 0.2, width - 0.12, 0.21);
  }
  for (const at of [0.04, 0.5, 0.95]) drawBoard(pen, x + 0.05, y + at, width - 0.1, 0.055, WALNUT, random);
  for (const side of [x, x + width - 0.07]) drawBoard(pen, side, y, 0.07, height, WALNUT, random);
  drawBoard(pen, x, y, width, 0.09, WALNUT, random);
  shadowed(pen, sharpness, 0.06, 0, -0.03, () => drawBoard(pen, x - 0.05, y + height, width + 0.1, BOOKCASE.top, 0x8a5030, random));
  const top = y + height + BOOKCASE.top;

  // The poinsettia, in a pot wrapped in foil.
  pen.save();
  pen.translate(x + 0.32, top);
  const pot = new Path2D("M-.12 0 L-.16 .2 L.16 .2 L.12 0 Z");
  shadowed(pen, sharpness, 0.08, 0.02, -0.01, () => {
    pen.fillStyle = css(BRASS);
    pen.fill(pot);
  });
  drawForm(pen, pot, 0xd0a040, [-0.16, 0, 0.32, 0.2], random, { strokes: 50, angle: 1.4, light: 0.6 });
  for (let i = 0; i < 26; i++) drawHolly(pen, 0, 0.28, between(random, 0.22, 0.34), between(random, -0.35, Math.PI + 0.35), mix(0x234a30, 0x5a8a4e, random()));
  for (const [fx, fy, size] of [[-0.17, 0.34, 0.8], [0.18, 0.33, 0.85], [0.01, 0.46, 1]] as const) {
    for (const [count, long, tone] of [[8, 0.2, 0.25], [7, 0.15, 0], [6, 0.09, -0.3]] as const) {
      for (let i = 0; i < count; i++) {
        const color = tone > 0 ? mix(0xc4222e, 0x3a0a12, tone) : mix(0xc4222e, 0xff9a80, -tone);
        drawHolly(pen, fx, fy, long * size, (i / count) * Math.PI * 2 + count, color);
      }
    }
    for (let i = 0; i < 6; i++) drawBead(pen, fx + Math.cos(i) * 0.016, fy + Math.sin(i) * 0.016, 0.01, 0xe8c84a);
  }
  pen.restore();

  // The globe, without the snow that moves in it.
  pen.save();
  pen.translate(GLOBE.x, GLOBE.y);
  drawTurned(pen, 0, -0.2, 0.09, [0.12, 0.125, 0.09, 0.1], WALNUT);
  const glass = pen.createRadialGradient(-0.04, 0.06, 0, 0, 0, 0.135);
  for (const [at, color] of [[0, 0xf2f9ff], [0.4, 0xa8c4dc], [1, 0x4a6684]] as const) glass.addColorStop(at, css(color));
  pen.fillStyle = glass;
  pen.beginPath();
  pen.arc(0, 0, GLOBE.radius + 0.005, 0, Math.PI * 2);
  pen.fill();
  const globe = new Path2D();
  globe.arc(0, 0, GLOBE.radius, 0, Math.PI * 2);
  inside(pen, globe, () => {
    drawOval(pen, 0xf8fbff, 0, -MOUND.below, MOUND.wide, MOUND.high);
    pen.fillStyle = css(0x2f6a4c);
    pen.fill(new Path2D("M-.04 .09 L-.09 -.07 L.01 -.07 Z M.04 .05 L.0 -.07 L.08 -.07 Z"));
  });
  drawLine(pen, "M-.085 .04 Q-.07 .09 -.03 .105", 0xffffff, 0.013, 0.85);
  pen.restore();
}

/** A winter evening in a gilt frame. */
function drawLandscape(pen: Pen, sharpness: number) {
  const random = seeded(199);
  const [x, y, width, height] = [-7.94, 3.62, 1.0, 0.78];
  shadowed(pen, sharpness, 0.16, 0.05, -0.06, () => {
    pen.fillStyle = css(BRASS);
    pen.fillRect(x, y, width, height);
  });
  for (const [inset, light, dark] of [[0, 0xf6d88c, 0x8a5e1e], [0.035, 0x9a6c24, 0xf3cf78], [0.07, 0xffe9ac, 0x7a5118]] as const) {
    const gilt = pen.createLinearGradient(x, y + height, x + width, y);
    gilt.addColorStop(0, css(light));
    gilt.addColorStop(0.5, css(BRASS));
    gilt.addColorStop(1, css(dark));
    pen.fillStyle = gilt;
    pen.fillRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
  }
  for (const [cx, cy] of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]] as const) drawBead(pen, cx + (cx > x ? -0.05 : 0.05), cy + (cy > y ? -0.05 : 0.05), 0.045, 0xe4b654);
  const [px, py, wide, high] = [x + 0.105, y + 0.105, width - 0.21, height - 0.21];
  pen.save();
  pen.beginPath();
  pen.rect(px, py, wide, high);
  pen.clip();
  const sky = pen.createLinearGradient(0, py + high, 0, py + high * 0.4);
  sky.addColorStop(0, "#5a7fa8");
  sky.addColorStop(0.55, "#e8b48c");
  sky.addColorStop(1, "#f8dca4");
  pen.fillStyle = sky;
  pen.fillRect(px, py, wide, high);
  drawOval(pen, 0xfff3c4, px + wide * 0.7, py + high * 0.56, 0.04);
  for (let i = 0; i < 16; i++) {
    const tx = px + (i / 15) * wide;
    const tall = between(random, 0.08, 0.18);
    pen.fillStyle = css(mix(0x2a4a54, 0x5a7078, random()));
    pen.beginPath();
    pen.moveTo(tx - 0.035, py + high * 0.38);
    pen.lineTo(tx, py + high * 0.38 + tall);
    pen.lineTo(tx + 0.035, py + high * 0.38);
    pen.fill();
  }
  pen.fillStyle = css(0xdfe6ee);
  pen.fill(new Path2D(`M${px} ${py} L${px} ${py + high * 0.44} C${px + wide * 0.3} ${py + high * 0.54} ${px + wide * 0.6} ${py + high * 0.32} ${px + wide} ${py + high * 0.46} L${px + wide} ${py} Z`));
  pen.fillStyle = css(0xf6f3ec);
  pen.fill(new Path2D(`M${px} ${py} L${px} ${py + high * 0.24} C${px + wide * 0.4} ${py + high * 0.4} ${px + wide * 0.7} ${py + high * 0.16} ${px + wide} ${py + high * 0.3} L${px + wide} ${py} Z`));
  // A horse and sleigh on their way home.
  pen.save();
  pen.translate(px + wide * 0.36, py + high * 0.33);
  drawLine(pen, "M-.09 0 L.02 0 C.05 0 .05 .03 .04 .035 M-.08 0 L-.085 .035 L.01 .035", 0x6a1c1c, 0.013);
  drawLine(pen, "M-.05 .045 L-.05 .075 M-.02 .045 L-.02 .07", 0x24303a, 0.02);
  drawLine(pen, "M.09 .04 L.15 .042 L.172 .075 M.095 .035 L.088 0 M.11 .035 L.114 0 M.142 .035 L.136 0 M.152 .035 L.162 .004", 0x4a2a18, 0.014);
  drawLine(pen, "M.03 .035 L.1 .045", 0x24120f, 0.004);
  pen.restore();
  for (let i = 0; i < 60; i++) {
    const [sx, sy] = [between(random, px, px + wide), between(random, py, py + high)];
    drawLine(pen, `M${sx} ${sy} l${between(random, 0.02, 0.07)} ${between(random, -0.006, 0.006)}`, random() < 0.5 ? 0xffffff : 0x7a6a78, 0.009, 0.16);
  }
  const inner = pen.createLinearGradient(0, py + high, 0, py + high - 0.06);
  inner.addColorStop(0, css(0x1c0d0a, 0.6));
  inner.addColorStop(1, css(0x1c0d0a, 0));
  pen.fillStyle = inner;
  pen.fillRect(px, py + high - 0.06, wide, 0.06);
  pen.restore();
}

// The right wall

/** Pegs by the window, with skates, a scarf, and a cap. */
function drawPegs(pen: Pen, sharpness: number) {
  const random = seeded(211);
  const [x, y] = [3.06, 4.12];
  shadowed(pen, sharpness, 0.08, 0.02, -0.04, () => drawBoard(pen, x, y, 1.06, 0.13, WALNUT, random));
  const pegs = [0.14, 0.53, 0.92].map((at) => x + at);
  // The skates, by their laces.
  pen.save();
  pen.translate(pegs[0]!, y + 0.04);
  drawLine(pen, "M0 0 C-.06 -.2 -.05 -.3 -.05 -.42 M0 0 C.05 -.2 .06 -.36 .07 -.52", 0xf3ead2, 0.011);
  for (const [sx, sy, turn] of [[0.07, -0.52, 0.1], [-0.06, -0.42, -0.1]] as const) {
    pen.save();
    pen.translate(sx, sy);
    pen.rotate(turn);
    const boot = new Path2D("M-.075 .04 L-.06 -.2 C-.06 -.27 .1 -.29 .155 -.27 C.19 -.255 .18 -.2 .13 -.185 C.08 -.17 .055 -.14 .055 -.09 L.06 .04 Z");
    shadowed(pen, sharpness, 0.06, 0.02, -0.03, () => {
      pen.fillStyle = css(0xe9dfc8);
      pen.fill(boot);
    });
    drawForm(pen, boot, 0xf0e8d4, [-0.08, -0.29, 0.27, 0.34], random, { strokes: 24, light: 0.6, dark: 0.4 });
    for (let i = 0; i < 6; i++) drawLine(pen, `M.012 ${0.015 - i * 0.03} l.045 -.012`, 0x8a6a44, 0.006);
    drawLine(pen, "M-.05 -.272 L.16 -.29", 0x4a2412, 0.022);
    drawLine(pen, "M-.03 -.28 L-.03 -.325 M.12 -.29 L.12 -.325", 0x7a8490, 0.014);
    drawLine(pen, "M-.09 -.335 L.16 -.335 C.2 -.335 .21 -.31 .2 -.29", 0x5a6470, 0.018);
    drawLine(pen, "M-.09 -.33 L.16 -.33 C.2 -.33 .205 -.31 .2 -.295", 0xf2f8fd, 0.007);
    pen.restore();
  }
  pen.restore();
  // The scarf.
  pen.save();
  pen.translate(pegs[1]!, y + 0.03);
  for (const [outline, box] of [["M-.02 0 C-.12 -.1 -.13 -.4 -.12 -.84 L.02 -.86 C.02 -.5 .04 -.2 .03 0 Z", [-0.14, -0.88, 0.2, 0.9]], ["M-.02 .02 C.06 -.06 .02 -.3 .03 -.6 L.16 -.58 C.15 -.3 .16 -.08 .05 .02 Z", [0, -0.62, 0.18, 0.66]]] as const) {
    const wool = new Path2D(outline);
    const foot = box[1] + 0.02;
    for (let fx = box[0] + 0.02; fx < box[0] + box[2] - 0.03; fx += 0.018) drawLine(pen, `M${fx} ${foot + 0.03} l0 -.09`, 0xc22f35, 0.009);
    shadowed(pen, sharpness, 0.07, 0.02, -0.03, () => {
      pen.fillStyle = css(RED);
      pen.fill(wool);
    });
    inside(pen, wool, () => {
      drawKnit(pen, box, 0.02, (row) => (row % 11 < 3 ? CREAM : row % 11 === 5 ? GREEN : null));
      const fold = pen.createLinearGradient(box[0], 0, box[0] + box[2], 0);
      fold.addColorStop(0, css(0x14060a, 0.35));
      fold.addColorStop(0.4, css(0xffffff, 0.14));
      fold.addColorStop(1, css(0x14060a, 0.4));
      pen.fillStyle = fold;
      pen.fillRect(box[0], box[1], box[2], box[3]);
    });
  }
  pen.restore();
  // The cap, with a bobble.
  pen.save();
  pen.translate(pegs[2]!, y - 0.04);
  const cap = new Path2D("M-.15 -.2 C-.16 0 -.06 .07 0 .07 C.06 .07 .16 0 .15 -.2 Z");
  shadowed(pen, sharpness, 0.08, 0.02, -0.03, () => {
    pen.fillStyle = css(0x2f5a7a);
    pen.fill(cap);
  });
  inside(pen, cap, () => drawKnit(pen, [-0.17, -0.22, 0.34, 0.32], 0.02, (row, stitch) => (row === 5 || row === 8 ? CREAM : (row === 6 || row === 7) && (row + stitch) % 2 ? CREAM : null)));
  shadowed(pen, sharpness, 0.04, 0, -0.01, () => {
    pen.fillStyle = css(CREAM);
    pen.beginPath();
    pen.roundRect(-0.165, -0.25, 0.33, 0.085, 0.035);
    pen.fill();
  });
  for (let i = 0; i < 17; i++) drawLine(pen, `M${-0.15 + i * 0.019} -.24 l0 .064`, 0xb09a70, 0.006, 0.7);
  for (let i = 0; i < 50; i++) {
    const [angle, far] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.052];
    drawLine(pen, `M0 .1 L${Math.cos(angle) * far} ${0.1 + Math.sin(angle) * far}`, mix(CREAM, 0xb09a70, random() * 0.7), 0.012);
  }
  pen.restore();
  for (const peg of pegs) drawBead(pen, peg, y + 0.065, 0.032, 0x9a5c30);
}

/** A sled with red runners, leaning on the wall. */
function drawSled(pen: Pen, sharpness: number) {
  const random = seeded(223);
  pen.save();
  pen.translate(3.6, 1.02);
  pen.rotate(-0.09);
  for (const side of [-1, 1]) {
    const runner = `M${side * 0.27} 0 L${side * 0.27} 1.62 C${side * 0.27} 1.86 ${side * 0.2} 1.94 ${side * 0.12} 1.92`;
    shadowed(pen, sharpness, 0.1, 0.05, -0.02, () => drawLine(pen, runner, 0x6e141c, 0.05));
    drawLine(pen, runner, 0xc42a34, 0.034);
    drawLine(pen, runner, 0xff9a90, 0.008, 0.8);
  }
  shadowed(pen, sharpness, 0.08, 0.03, -0.03, () => {
    for (const at of [0.35, 0.95, 1.5]) drawBoard(pen, -0.31, at, 0.62, 0.075, 0x8a5a30, random);
    for (const [at, wide, high] of [[-0.22, 0.11, 1.5], [-0.09, 0.18, 1.62], [0.11, 0.11, 1.5]] as const) drawBoard(pen, at, 0.2, wide, high, 0xc08a4c, random);
  });
  drawBoard(pen, -0.36, 1.66, 0.72, 0.08, 0x8a5a30, random);
  // A painted star, and the rope.
  pen.fillStyle = css(0xb8242e);
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const [angle, far] = [Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 0.032 : 0.075];
    pen.lineTo(Math.cos(angle) * far, 1.18 + Math.sin(angle) * far);
  }
  pen.fill();
  drawLine(pen, "M-.33 1.7 C-.3 1.1 .2 1.0 .33 1.7", 0x6a4a28, 0.026);
  drawLine(pen, "M-.33 1.7 C-.3 1.1 .2 1.0 .33 1.7", 0xe0bf88, 0.013);
  drawBow(pen, 0.33, 1.72, 0.12, GREEN);
  pen.restore();
}

/** The letters of the sampler, a cross-stitch to each mark. */
const LETTERS = ["#...#..###..#####.#....", "##..#.#...#.#.....#....", "#.#.#.#...#.####..#....", "#..##.#...#.#.....#....", "#...#..###..#####.#####"];

/** A cross-stitch sampler in a wooden frame, which says NOEL. */
function drawSampler(pen: Pen, sharpness: number) {
  const random = seeded(227);
  const [x, y, width, height] = [3.14, 4.78, 0.9, 0.62];
  shadowed(pen, sharpness, 0.12, 0.04, -0.05, () => {
    pen.fillStyle = css(WALNUT);
    pen.fillRect(x, y, width, height);
  });
  for (const at of [y, y + height - 0.055]) drawBoard(pen, x, at, width, 0.055, WALNUT, random);
  for (const at of [x, x + width - 0.055]) drawBoard(pen, at, y, 0.055, height, WALNUT, random);
  pen.fillStyle = css(0xf3e9cf);
  pen.fillRect(x + 0.055, y + 0.055, width - 0.11, height - 0.11);
  const gauge = 0.026;
  const stitch = (col: number, row: number, color: number) => {
    const [sx, sy] = [x + 0.072 + col * gauge, y + height - 0.09 - row * gauge];
    drawLine(pen, `M${sx} ${sy} l${gauge * 0.8} ${gauge * 0.8} M${sx + gauge * 0.8} ${sy} l${-gauge * 0.8} ${gauge * 0.8}`, color, gauge * 0.3);
  };
  const [cols, rows] = [29, 17];
  for (let col = 0; col < cols; col++) {
    for (const row of [0, rows - 1]) stitch(col, row, col % 3 ? GREEN : RED);
  }
  for (let row = 1; row < rows - 1; row++) for (const col of [0, cols - 1]) stitch(col, row, row % 3 ? GREEN : RED);
  LETTERS.forEach((line, row) => [...line].forEach((mark, col) => mark === "#" && stitch(col + 3, row + 3, RED)));
  for (const middle of [4, 14, 24]) {
    for (let row = 0; row < 5; row++) for (let col = -Math.ceil(row / 1.4); col <= Math.ceil(row / 1.4); col++) stitch(middle + col, row + 9, GREEN);
    stitch(middle, 14, 0x7a4526);
  }
  for (const middle of [9, 19]) for (const [dx, dy] of [[0, 0], [1, 1], [-1, 1], [0, 2], [0, 1], [2, 1], [-2, 1], [0, -1], [0, 3]] as const) stitch(middle + dx, 11 + dy, 0x3b6a94);
}

// The mantel

/** Boughs of fir and holly along the back of the mantel, and candles in brass sticks. */
function drawMantel(pen: Pen, sharpness: number) {
  const random = seeded(229);
  const [from, to] = [RADIO.x + RADIO.width / 2 + 0.08, HEARTH.x + MANTEL.width / 2 - 0.06];
  const count = 34;
  for (let i = 0; i < count * 2; i++) {
    const x = from + ((to - from) * (i % count)) / count;
    const way = random() < 0.5 ? -1 : 1;
    const tip = { x: x + way * between(random, 0.06, 0.2), y: MANTEL.y + between(random, 0.02, 0.17) };
    drawSpray(pen, { from: { x, y: MANTEL.y + 0.02 }, to: tip, light: clamp(0.4 + between(random, -0.2, 0.35) + (i < count ? -0.12 : 0.1)), fresh: 0, needle: 0.07 }, random);
  }
  for (let i = 0; i < 6; i++) {
    const x = from + 0.12 + ((to - from - 0.24) * i) / 5;
    for (const turn of [0.35, 1.5, 2.7]) drawHolly(pen, x, MANTEL.y + 0.06, 0.13, turn + between(random, -0.2, 0.2), mix(0x24503a, 0x6a9a5a, random()));
    for (const [dx, dy] of [[-0.025, 0.05], [0.022, 0.055], [0, 0.088]] as const) drawBerry(pen, x + dx, MANTEL.y + dy, 0.023);
  }
  for (const { x, y } of CANDLES) {
    const foot = MANTEL.y + 0.005;
    const cup = y - 0.24;
    shadowed(pen, sharpness, 0.08, 0.03, -0.02, () => drawTurned(pen, x, foot, cup - foot, [0.085, 0.075, 0.03, 0.018, 0.038, 0.016, 0.022, 0.05], BRASS));
    const wax = pen.createLinearGradient(x - 0.03, 0, x + 0.03, 0);
    wax.addColorStop(0, "#d8c49c");
    wax.addColorStop(0.4, "#fffaea");
    wax.addColorStop(1, "#c4ac80");
    pen.fillStyle = wax;
    pen.fillRect(x - 0.027, cup, 0.054, 0.2);
    drawOval(pen, 0xfff0c4, x, cup + 0.2, 0.027, 0.01);
    drawLine(pen, `M${x - 0.022} ${cup + 0.2} l0 -.06 M${x + 0.014} ${cup + 0.2} l0 -.035`, 0xfffaea, 0.014);
    drawLine(pen, `M${x} ${cup + 0.2} l.002 .03`, 0x24120f, 0.007);
  }
}

/** A candle's flame, with its wick at 0, 0. */
export function paintCandleFlame(sharpness: number): Sprite {
  return paint(around(0.12), sharpness, (pen) => {
    for (const [size, color, alpha] of [[1, 0xf08a28, 0.85], [0.78, 0xffc24a, 1], [0.5, 0xfff6cc, 1]] as const) {
      pen.fillStyle = css(color, alpha);
      pen.fill(new Path2D(`M0 ${-0.012 * size} C${0.034 * size} ${-0.008} ${0.03 * size} ${0.045 * size} 0 ${0.115 * size} C${-0.03 * size} ${0.045 * size} ${-0.034 * size} ${-0.008} 0 ${-0.012 * size} Z`));
    }
  });
}
