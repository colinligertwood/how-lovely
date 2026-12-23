import type { Sprite } from "pixi.js";
import { BELOW_FLOOR, CRATE, FIRE, FLOOR_BACK, HEARTH, MANTEL, RACK, SWITCH, clockPlace, lanternPlace, windowPlace } from "./layout";
import { around, between, clamp, css, mix, paint, seeded, type Pen } from "./paint";
import { drawSpray } from "./tree";

const PLASTER = 0xe6d2a6;
const OAK = 0x9a6435;
const DARK_OAK = 0x74451f;
const BRASS = 0xc99537;
const STONES = [0xa79d8e, 0xb7a78d, 0x948f88, 0xc0b094, 0x969a9d, 0xa88f7c, 0x87827c, 0xb09a80];
const BEAM = 0.26;

/** What's visible, in metres. */
export interface Screen {
  left: number;
  right: number;
  top: number;
}

const screenArea = ({ left, right, top }: Screen) => ({ left, right, bottom: -BELOW_FLOOR, top });

/** Everything in the room that never moves, with holes for the window's glass. */
export function paintInterior(screen: Screen, sharpness: number): Sprite {
  return paint(screenArea(screen), sharpness, (pen) => {
    drawPlaster(pen, screen);
    drawFloor(pen, screen);
    drawBeam(pen, screen, sharpness);
    drawWindow(pen, screen, sharpness);
    drawChimney(pen, screen, sharpness);
    drawFireplace(pen, sharpness);
    drawClock(pen, screen.top, sharpness);
    drawLanternBody(pen, screen.top, sharpness);
    drawSwitchPlate(pen, sharpness);
  });
}

/** Troweled plaster, a little uneven. */
function drawPlaster(pen: Pen, { left, right, top }: Screen) {
  const random = seeded(3);
  pen.fillStyle = css(PLASTER);
  pen.fillRect(left, 0, right - left, top);
  for (let i = 0; i < (right - left) * top * 55; i++) {
    const [x, y] = [between(random, left - 0.2, right), between(random, FLOOR_BACK, top)];
    const angle = between(random, 0, Math.PI);
    const long = between(random, 0.12, 0.42);
    pen.strokeStyle = css(mix(PLASTER, [0xfff2cf, 0xc9a978, 0xd8c39c, 0xe8c79a][i % 4]!, 0.5), between(random, 0.12, 0.34));
    pen.lineWidth = between(random, 0.05, 0.16);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(angle) * long * 0.5, y + Math.sin(angle) * long * 0.6, x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    pen.stroke();
  }
  const shade = pen.createLinearGradient(0, top - BEAM, 0, top - BEAM - 0.5);
  shade.addColorStop(0, css(0x5a3820, 0.5));
  shade.addColorStop(1, css(0x5a3820, 0));
  pen.fillStyle = shade;
  pen.fillRect(left, top - BEAM - 0.5, right - left, 0.5);
}

/** A board with its grain along its length, lit from above and to the left. */
export function drawBoard(pen: Pen, x: number, y: number, width: number, height: number, tone: number, random: () => number, edge = 0.012) {
  const along = width > height;
  const wood = along ? pen.createLinearGradient(0, y + height, 0, y) : pen.createLinearGradient(x, 0, x + width, 0);
  wood.addColorStop(0, css(mix(tone, 0xffdf9f, 0.28)));
  wood.addColorStop(0.2, css(mix(tone, 0xffdf9f, 0.06)));
  wood.addColorStop(1, css(mix(tone, 0x2a1714, 0.28)));
  pen.save();
  pen.fillStyle = wood;
  pen.fillRect(x, y, width, height);
  pen.beginPath();
  pen.rect(x, y, width, height);
  pen.clip();
  const [long, wide] = along ? [width, height] : [height, width];
  const lines = Math.round(10 + wide * 60);
  for (let i = 0; i < lines; i++) {
    const at = random() * wide;
    const start = random() < 0.5 ? 0 : random() * long;
    const end = Math.min(start + between(random, 0.4, 2.6), long);
    const [a, b] = [at + between(random, -0.014, 0.014), at + between(random, -0.014, 0.014)];
    pen.strokeStyle = css(random() < 0.62 ? 0x3a2016 : 0xffe0a6, between(random, 0.06, 0.22));
    pen.lineWidth = between(random, 0.003, 0.011);
    pen.beginPath();
    if (along) {
      pen.moveTo(x + start, y + at);
      pen.bezierCurveTo(x + start + (end - start) * 0.3, y + a, x + start + (end - start) * 0.65, y + b, x + end, y + at);
    } else {
      pen.moveTo(x + at, y + start);
      pen.bezierCurveTo(x + a, y + start + (end - start) * 0.3, x + b, y + start + (end - start) * 0.65, x + at, y + end);
    }
    pen.stroke();
  }
  pen.fillStyle = css(0xffe6b4, 0.5);
  pen.fillRect(x, y + height - edge, width, edge);
  pen.fillRect(x, y, edge * 0.7, height);
  pen.fillStyle = css(0x2a1510, 0.5);
  pen.fillRect(x, y, width, edge);
  pen.fillRect(x + width - edge * 0.7, y, edge * 0.7, height);
  pen.restore();
}

/** Draws something with a soft shadow, `size` metres wide, on what's behind it. */
function shadowed(pen: Pen, sharpness: number, size: number, dx: number, dy: number, draw: () => void) {
  pen.save();
  pen.shadowColor = "rgba(40, 20, 14, 0.6)";
  pen.shadowBlur = size * sharpness;
  pen.shadowOffsetX = dx * sharpness;
  pen.shadowOffsetY = -dy * sharpness;
  draw();
  pen.restore();
}

/** Floorboards that run away from us, with a polish that catches the light. */
function drawFloor(pen: Pen, { left, right }: Screen) {
  const random = seeded(8);
  const eye = { x: -0.4, y: 5.4 };
  const back = (x: number) => eye.x + ((x - eye.x) * (eye.y - FLOOR_BACK)) / (eye.y + BELOW_FLOOR);
  pen.fillStyle = css(0x7e4f2a);
  pen.fillRect(left, -BELOW_FLOOR, right - left, FLOOR_BACK + BELOW_FLOOR);
  let x = left - 2.2;
  while (x < right + 2.2) {
    const wide = between(random, 0.24, 0.34);
    const tone = mix(0xb67c45, [0x8f5a2e, 0xd19a5e, 0xa66d3b][Math.floor(random() * 3)]!, random() * 0.6);
    const [a, b] = [x + 0.006, x + wide - 0.006];
    pen.save();
    pen.beginPath();
    pen.moveTo(a, -BELOW_FLOOR);
    pen.lineTo(b, -BELOW_FLOOR);
    pen.lineTo(back(b), FLOOR_BACK);
    pen.lineTo(back(a), FLOOR_BACK);
    pen.closePath();
    const board = pen.createLinearGradient(0, FLOOR_BACK, 0, -BELOW_FLOOR);
    board.addColorStop(0, css(mix(tone, 0x3c2214, 0.42)));
    board.addColorStop(0.3, css(tone));
    board.addColorStop(1, css(mix(tone, 0xffd79a, 0.14)));
    pen.fillStyle = board;
    pen.fill();
    pen.clip();
    for (let i = 0; i < 12; i++) {
      const at = between(random, a, b);
      pen.strokeStyle = css(random() < 0.6 ? 0x4a2a16 : 0xffdca0, between(random, 0.07, 0.24));
      pen.lineWidth = between(random, 0.004, 0.011);
      pen.beginPath();
      pen.moveTo(at, -BELOW_FLOOR);
      pen.quadraticCurveTo((at + back(at)) / 2 + between(random, -0.03, 0.03), 0.5, back(at), FLOOR_BACK);
      pen.stroke();
    }
    const joint = between(random, 0, 1.1);
    pen.strokeStyle = css(0x3c2012, 0.6);
    pen.lineWidth = 0.012;
    pen.beginPath();
    pen.moveTo(x - 1, joint);
    pen.lineTo(x + 1.4, joint);
    pen.stroke();
    pen.restore();
    x += wide;
  }
  drawBoard(pen, left, FLOOR_BACK, right - left, 0.22, OAK, random);
  pen.fillStyle = css(0x24120c, 0.4);
  pen.fillRect(left, FLOOR_BACK - 0.05, right - left, 0.05);
}

function drawBeam(pen: Pen, { left, right, top }: Screen, sharpness: number) {
  const random = seeded(9);
  shadowed(pen, sharpness, 0.14, 0, -0.05, () => drawBoard(pen, left, top - BEAM, right - left, BEAM, DARK_OAK, random, 0.02));
}

/** A wide oak frame, with snow against the panes. */
function drawWindow(pen: Pen, { top }: Screen, sharpness: number) {
  const random = seeded(23);
  const place = windowPlace(top);
  const { left, right, bottom, frame, bar } = place;
  const [width, height] = [right - left, place.top - bottom];
  shadowed(pen, sharpness, 0.12, 0.04, -0.05, () => {
    pen.fillStyle = css(OAK);
    pen.fillRect(left, bottom, width, height);
  });
  pen.clearRect(left + 0.05, bottom + 0.05, width - 0.1, height - 0.1);
  const uprights = [left + frame, -1.65, -1.5, 1.5, 1.65, right - frame];
  for (const [from, to] of [[uprights[0]!, uprights[1]!], [uprights[2]!, uprights[3]!], [uprights[4]!, uprights[5]!]] as const) {
    drawFrost(pen, from, to, bottom + frame, bar, random);
  }
  // The glass is darker just inside the frame.
  const inset = (x: number, y: number, w: number, h: number) => {
    const shade = w > h ? pen.createLinearGradient(0, y + h, 0, y) : pen.createLinearGradient(x, 0, x + w, 0);
    shade.addColorStop(0, css(0x281a20, 0.45));
    shade.addColorStop(1, css(0x281a20, 0));
    pen.fillStyle = shade;
    pen.fillRect(x, y, w, h);
  };
  for (const [from, to] of [[uprights[0]!, -1.65], [-1.5, 1.5], [1.65, uprights[5]!]] as const) inset(from, bar - 0.08, to - from, 0.08);
  inset(left + frame, place.top - frame - 0.08, width - frame * 2, 0.08);
  for (const x of [left + frame, -1.5, 1.65]) inset(x, bottom, 0.06, height);

  drawBoard(pen, left, bar, width, 0.15, OAK, random);
  for (const x of [-0.8, 0.7]) drawBoard(pen, x, bar + 0.15, 0.1, place.top - frame - bar - 0.15, OAK, random);
  for (const x of [-1.65, 1.5]) drawBoard(pen, x, bottom, 0.15, height, OAK, random);
  for (const x of [left, right - frame]) drawBoard(pen, x, bottom, frame, height, OAK, random, 0.016);
  shadowed(pen, sharpness, 0.06, 0, -0.03, () => {
    drawBoard(pen, left - 0.06, place.top - frame, width + 0.12, frame, mix(OAK, 0xffdf9f, 0.05), random, 0.016);
    drawBoard(pen, left - 0.1, bottom, width + 0.2, 0.2, mix(OAK, 0xffdf9f, 0.08), random, 0.02);
  });
}

/** Snow settled along the bottom of a pane, and frost in its corners. */
function drawFrost(pen: Pen, left: number, right: number, bottom: number, top: number, random: () => number) {
  const wide = right - left;
  pen.fillStyle = css(0xf6f9fd, 0.96);
  pen.beginPath();
  pen.moveTo(left, bottom);
  pen.lineTo(left, bottom + 0.2);
  pen.bezierCurveTo(left + wide * 0.18, bottom + 0.05, left + wide * 0.6, bottom + 0.03, right, bottom + between(random, 0.1, 0.18));
  pen.lineTo(right, bottom);
  pen.fill();
  for (let i = 0; i < 260; i++) {
    const far = random() < 0.5;
    const high = random() < 0.35;
    const [along, up] = [random() ** 2.2 * 0.42, random() ** 2.2 * 0.5];
    if (along / 0.42 + up / 0.5 > 1.1) continue;
    pen.fillStyle = css(0xf2f8fd, between(random, 0.12, 0.5));
    pen.beginPath();
    pen.arc(far ? right - along : left + along, high ? top - up : bottom + up, between(random, 0.006, 0.026), 0, Math.PI * 2);
    pen.fill();
  }
}

/** One rounded field stone, lit from above and to the left. */
function drawStone(pen: Pen, x: number, y: number, wide: number, high: number, random: () => number, color = STONES[Math.floor(random() * STONES.length)]!) {
  const points = Array.from({ length: 11 }, (_, i) => {
    const angle = (i / 11) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const size = between(random, 0.9, 1.06);
    // Between a circle and a square, as stones that have been fitted together are.
    const square = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.62;
    return { x: x + (c * square * size * wide) / 1.98, y: y + (s * square * size * high) / 1.98 };
  });
  const between2 = (a: { x: number; y: number }, b: { x: number; y: number }) => [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;
  pen.save();
  pen.beginPath();
  pen.moveTo(...between2(points.at(-1)!, points[0]!));
  points.forEach((point, i) => pen.quadraticCurveTo(point.x, point.y, ...between2(point, points[(i + 1) % points.length]!)));
  pen.closePath();
  pen.fillStyle = css(color);
  pen.fill();
  pen.clip();
  for (let i = 0; i < 9; i++) {
    pen.strokeStyle = css(mix(color, [0xfff0d6, 0x5d5148, 0x9aa3ab, 0xb98f68][i % 4]!, 0.5), between(random, 0.12, 0.34));
    pen.lineWidth = between(random, 0.02, 0.06);
    const [px, py] = [x + between(random, -0.6, 0.4) * wide, y + between(random, -0.5, 0.5) * high];
    pen.beginPath();
    pen.moveTo(px, py);
    pen.quadraticCurveTo(px + wide * 0.2, py + 0.02, px + wide * between(random, 0.25, 0.5), py + between(random, -0.03, 0.03));
    pen.stroke();
  }
  const form = pen.createLinearGradient(x - wide * 0.3, y + high * 0.55, x + wide * 0.3, y - high * 0.55);
  form.addColorStop(0, css(0xfff4dc, 0.42));
  form.addColorStop(0.35, css(0xfff4dc, 0));
  form.addColorStop(0.6, css(0x2c2220, 0));
  form.addColorStop(1, css(0x2c2220, 0.55));
  pen.fillStyle = form;
  pen.fillRect(x - wide, y - high, wide * 2, high * 2);
  pen.restore();
}

/** Rows of field stones, all the way up to the beam. */
function drawChimney(pen: Pen, { top }: Screen, sharpness: number) {
  const random = seeded(31);
  const [left, right, high] = [HEARTH.x - HEARTH.width / 2, HEARTH.x + HEARTH.width / 2, top - BEAM];
  shadowed(pen, sharpness, 0.2, 0.06, -0.02, () => {
    pen.fillStyle = "#6f6257";
    pen.fillRect(left, FLOOR_BACK, HEARTH.width, high - FLOOR_BACK);
  });
  for (let y = FLOOR_BACK; y < high; ) {
    const row = Math.min(between(random, 0.2, 0.34), high - y);
    for (let x = left - random() * 0.12; x < right - 0.04; ) {
      const wide = Math.min(between(random, 0.24, 0.56), right + 0.05 - x);
      drawStone(pen, x + wide / 2, y + row / 2 + between(random, -0.015, 0.015), wide - 0.022, Math.max(row, 0.1) - 0.02, random);
      x += wide;
    }
    y += row;
  }
}

/** The opening and its arch, the hearth, and the mantel with its hooks. */
function drawFireplace(pen: Pen, sharpness: number) {
  const random = seeded(37);
  const { x, bottom, width, height } = FIRE;
  const [left, right, top] = [x - width / 2, x + width / 2, bottom + height];
  pen.fillStyle = "#6f6257";
  pen.fillRect(left - 0.12, bottom, width + 0.24, height + 0.24);
  const arch = 9;
  for (let i = 0; i < arch; i++) {
    const wide = (width + 0.26) / arch;
    drawStone(pen, left - 0.13 + (i + 0.5) * wide, top + 0.12, wide - 0.012, i === 4 ? 0.29 : 0.24, random, STONES[(i * 3) % 4]!);
  }
  for (const side of [left - 0.07, right + 0.07]) {
    for (let y = bottom; y < top - 0.05; y += 0.24) drawStone(pen, side, y + 0.12, 0.16, 0.225, random);
  }

  // The firebox: sooty bricks, darker towards the top.
  pen.save();
  pen.beginPath();
  pen.rect(left, bottom, width, height);
  pen.clip();
  pen.fillStyle = "#1d1210";
  pen.fillRect(left, bottom, width, height);
  for (let row = 0; row * 0.105 < height; row++) {
    for (let bx = left - (row % 2) * 0.12; bx < right; bx += 0.24) {
      pen.fillStyle = css(mix(0x6b3a2a, 0x3b211b, random()), clamp(0.95 - (row * 0.105) / height));
      pen.fillRect(bx + 0.008, bottom + row * 0.105 + 0.008, 0.224, 0.09);
    }
  }
  const soot = pen.createLinearGradient(left, 0, right, 0);
  soot.addColorStop(0, css(0x0c0706, 0.85));
  soot.addColorStop(0.25, css(0x0c0706, 0.1));
  soot.addColorStop(0.75, css(0x0c0706, 0.1));
  soot.addColorStop(1, css(0x0c0706, 0.85));
  pen.fillStyle = soot;
  pen.fillRect(left, bottom, width, height);
  pen.restore();

  // The hearth: a raised step of flat stones.
  const [from, wide, low] = [HEARTH.x - HEARTH.width / 2 - 0.1, HEARTH.width + 0.25, FLOOR_BACK - 0.06];
  shadowed(pen, sharpness, 0.12, 0, -0.05, () => {
    pen.fillStyle = "#7a6e62";
    pen.fillRect(from, low, wide, HEARTH.top - low);
  });
  for (let sx = from; sx < from + wide - 0.05; ) {
    const size = Math.min(between(random, 0.4, 0.7), from + wide - sx);
    drawStone(pen, sx + size / 2, low + 0.12, size - 0.02, 0.23, random);
    sx += size;
  }
  const slab = pen.createLinearGradient(0, HEARTH.top, 0, HEARTH.top - 0.16);
  slab.addColorStop(0, "#d8cbb2");
  slab.addColorStop(0.55, "#b7a78d");
  slab.addColorStop(1, "#7c6e5f");
  pen.fillStyle = slab;
  pen.beginPath();
  pen.roundRect(from - 0.03, HEARTH.top - 0.16, wide + 0.06, 0.16, 0.03);
  pen.fill();
  for (let i = 0; i < 40; i++) {
    pen.strokeStyle = css(random() < 0.5 ? 0xf2e8d2 : 0x6d6052, between(random, 0.12, 0.35));
    pen.lineWidth = between(random, 0.004, 0.014);
    const [sx, sy] = [between(random, from, from + wide - 0.3), HEARTH.top - between(random, 0.02, 0.13)];
    pen.beginPath();
    pen.moveTo(sx, sy);
    pen.lineTo(sx + between(random, 0.08, 0.3), sy + between(random, -0.01, 0.01));
    pen.stroke();
  }

  // The mantel, a thick oak beam on two brackets.
  const shelf = HEARTH.x - MANTEL.width / 2;
  shadowed(pen, sharpness, 0.22, 0.02, -0.12, () => {
    for (const bx of [shelf + 0.16, shelf + MANTEL.width - 0.34]) drawBoard(pen, bx, MANTEL.y - 0.46, 0.18, 0.26, DARK_OAK, random);
    drawBoard(pen, shelf, MANTEL.y - 0.22, MANTEL.width, 0.22, mix(OAK, DARK_OAK, 0.4), random, 0.022);
  });
  for (const hook of RACK.xs) {
    pen.strokeStyle = css(0x5e3d12);
    pen.lineWidth = 0.03;
    const curve = () => {
      pen.beginPath();
      pen.moveTo(hook, RACK.y + 0.07);
      pen.lineTo(hook, RACK.y + 0.015);
      pen.arc(hook + 0.022, RACK.y + 0.01, 0.022, Math.PI, Math.PI * 1.9);
      pen.stroke();
    };
    curve();
    pen.strokeStyle = css(0xf3cf78);
    pen.lineWidth = 0.014;
    curve();
  }
}

/** The clock's face, in a wreath of fir with berries and a bow. */
function drawClock(pen: Pen, height: number, sharpness: number) {
  const random = seeded(41);
  const { x, y, face, wreath } = clockPlace(height);
  pen.save();
  pen.translate(x, y);
  shadowed(pen, sharpness, 0.16, 0.05, -0.07, () => {
    pen.strokeStyle = "#1c3626";
    pen.lineWidth = wreath * 0.22;
    pen.beginPath();
    pen.arc(0, 0, wreath, 0, Math.PI * 2);
    pen.stroke();
  });
  const sprigs = 74;
  for (let i = 0; i < sprigs * 2; i++) {
    const angle = (i / sprigs) * Math.PI * 2 + between(random, -0.05, 0.05);
    const [near, far] = [wreath * between(random, 0.92, 1.04), wreath * between(random, 0.9, 1.24)];
    const turn = angle + between(random, 0.16, 0.34);
    const light = clamp(0.5 + 0.28 * Math.sin(angle + 0.8) + between(random, -0.15, 0.15) + (i > sprigs ? 0.1 : -0.15));
    drawSpray(
      pen,
      { from: { x: Math.cos(angle) * near, y: Math.sin(angle) * near }, to: { x: Math.cos(turn) * far, y: Math.sin(turn) * far }, light, fresh: 0, needle: wreath * 0.13 },
      random,
    );
  }
  for (const [angle, count] of [[0.5, 3], [1.35, 2], [2.2, 3], [3.1, 2], [3.95, 3], [5.5, 3]] as const) {
    for (let i = 0; i < count; i++) {
      const at = angle + i * 0.09;
      drawBerry(pen, Math.cos(at) * wreath * (1 + (i % 2) * 0.09), Math.sin(at) * wreath * (1 + (i % 2) * 0.09), wreath * 0.055);
    }
  }

  // An oak rim, and a dial like old ivory.
  shadowed(pen, sharpness, 0.05, 0, -0.02, () => {
    const rim = pen.createLinearGradient(-face, face, face, -face);
    rim.addColorStop(0, "#d49a56");
    rim.addColorStop(0.5, css(OAK));
    rim.addColorStop(1, "#4b2a14");
    pen.fillStyle = rim;
    pen.beginPath();
    pen.arc(0, 0, face * 1.08, 0, Math.PI * 2);
    pen.fill();
  });
  const dial = pen.createRadialGradient(-face * 0.25, face * 0.3, 0, 0, 0, face);
  dial.addColorStop(0, "#fffaea");
  dial.addColorStop(0.75, "#f6e9c8");
  dial.addColorStop(1, "#cfb686");
  pen.fillStyle = dial;
  pen.beginPath();
  pen.arc(0, 0, face * 0.96, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = css(0x4a2c18, 0.8);
  pen.lineWidth = face * 0.012;
  for (let i = 0; i < 60; i++) {
    const angle = (i * Math.PI) / 30;
    pen.beginPath();
    pen.moveTo(Math.sin(angle) * face * 0.93, Math.cos(angle) * face * 0.93);
    pen.lineTo(Math.sin(angle) * face * (i % 5 ? 0.9 : 0.86), Math.cos(angle) * face * (i % 5 ? 0.9 : 0.86));
    pen.stroke();
  }
  pen.fillStyle = "#3a2116";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  // Letters are drawn a hundred times larger, since a font can't be a fraction of a pixel high.
  pen.font = `600 ${face * 19}px Georgia, serif`;
  for (let i = 1; i <= 12; i++) {
    const angle = (i * Math.PI) / 6;
    pen.save();
    pen.translate(Math.sin(angle) * face * 0.72, Math.cos(angle) * face * 0.72);
    pen.scale(0.01, -0.01);
    pen.fillText(String(i), 0, 0);
    pen.restore();
  }
  drawBow(pen, 0, -wreath * 1.04, wreath * 0.3, 0xb3202a);
  pen.restore();
}

export function drawBerry(pen: Pen, x: number, y: number, size: number, color = 0xb8222b) {
  const berry = pen.createRadialGradient(x - size * 0.35, y + size * 0.35, 0, x, y, size);
  berry.addColorStop(0, css(mix(color, 0xffffff, 0.7)));
  berry.addColorStop(0.35, css(color));
  berry.addColorStop(1, css(mix(color, 0x1c0f14, 0.6)));
  pen.fillStyle = berry;
  pen.beginPath();
  pen.arc(x, y, size, 0, Math.PI * 2);
  pen.fill();
}

/** A satin bow with two loops and two tails. */
export function drawBow(pen: Pen, x: number, y: number, size: number, color: number, tails = true) {
  const dark = mix(color, 0x1c0f14, 0.5);
  const lit = mix(color, 0xffffff, 0.4);
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  for (const side of [-1, 1]) {
    const satin = pen.createLinearGradient(0, 0, side, 0.35);
    satin.addColorStop(0, css(dark));
    satin.addColorStop(0.45, css(side < 0 ? lit : mix(color, lit, 0.45)));
    satin.addColorStop(0.75, css(color));
    satin.addColorStop(1, css(dark));
    pen.fillStyle = satin;
    if (tails) {
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(side * 0.22, -0.4, side * 0.62, -0.85);
      pen.lineTo(side * 0.5, -0.98);
      pen.lineTo(side * 0.34, -0.92);
      pen.quadraticCurveTo(side * 0.08, -0.5, 0, 0);
      pen.fill();
    }
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.bezierCurveTo(side * 0.35, 0.62, side * 1.12, 0.55, side * 1, 0.05);
    pen.bezierCurveTo(side * 0.92, -0.36, side * 0.35, -0.22, 0, 0);
    pen.fill();
    pen.fillStyle = css(dark, 0.7);
    pen.beginPath();
    pen.moveTo(side * 0.16, 0.03);
    pen.bezierCurveTo(side * 0.45, 0.32, side * 0.82, 0.3, side * 0.78, 0.06);
    pen.bezierCurveTo(side * 0.7, -0.12, side * 0.4, -0.08, side * 0.16, 0.03);
    pen.fill();
  }
  const knot = pen.createRadialGradient(-0.06, 0.08, 0, 0, 0, 0.22);
  knot.addColorStop(0, css(lit));
  knot.addColorStop(1, css(mix(color, dark, 0.4)));
  pen.fillStyle = knot;
  pen.beginPath();
  pen.ellipse(0, 0, 0.2, 0.18, 0, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
}

/** One of the clock's hands, pointing up from 0, 0. */
export function paintHand(length: number, width: number, sharpness: number): Sprite {
  return paint({ left: -width * 3, right: width * 3, bottom: -length * 0.3, top: length * 1.05 }, sharpness, (pen) => {
    pen.fillStyle = "#23150f";
    pen.strokeStyle = "#23150f";
    pen.lineWidth = width * 0.8;
    pen.beginPath();
    pen.moveTo(0, -length * 0.2);
    pen.lineTo(0, length * 0.7);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(0, length);
    pen.quadraticCurveTo(width * 2.2, length * 0.72, 0, length * 0.62);
    pen.quadraticCurveTo(-width * 2.2, length * 0.72, 0, length);
    pen.fill();
    pen.beginPath();
    pen.arc(0, 0, width * 1.5, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = css(BRASS);
    pen.beginPath();
    pen.arc(0, 0, width * 0.7, 0, Math.PI * 2);
    pen.fill();
  });
}

/** The sun or the moon in the small window of the clock's face. */
export function paintDayMark(body: "sun" | "moon", size: number, sharpness: number): Sprite {
  return paint(around(size * 1.15), sharpness, (pen) => {
    pen.fillStyle = css(BRASS);
    pen.beginPath();
    pen.arc(0, 0, size * 1.12, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = body === "sun" ? "#a9d0ea" : "#23315f";
    pen.beginPath();
    pen.arc(0, 0, size, 0, Math.PI * 2);
    pen.fill();
    if (body === "sun") {
      pen.strokeStyle = "#f3b43a";
      pen.lineWidth = size * 0.13;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        pen.beginPath();
        pen.moveTo(Math.cos(angle) * size * 0.5, Math.sin(angle) * size * 0.5);
        pen.lineTo(Math.cos(angle) * size * 0.82, Math.sin(angle) * size * 0.82);
        pen.stroke();
      }
      pen.fillStyle = "#f9c64e";
      pen.beginPath();
      pen.arc(0, 0, size * 0.46, 0, Math.PI * 2);
      pen.fill();
    } else {
      pen.fillStyle = "#fbf0c4";
      pen.beginPath();
      pen.arc(0, 0, size * 0.62, 1.0, -1.7, false);
      pen.quadraticCurveTo(size * 0.32, -size * 0.1, Math.cos(1) * size * 0.62, Math.sin(1) * size * 0.62);
      pen.fill();
      for (const [sx, sy] of [[0.55, 0.3], [0.45, -0.4], [0.72, -0.08]] as const) {
        pen.beginPath();
        pen.arc(sx * size, sy * size, size * 0.06, 0, Math.PI * 2);
        pen.fill();
      }
    }
  });
}

const LANTERN = { half: 0.17, up: 0.18, down: 0.22 };

function drawLanternBody(pen: Pen, height: number, sharpness: number) {
  const random = seeded(53);
  const { x, y } = lanternPlace(height);
  const { half, up, down } = LANTERN;
  pen.strokeStyle = css(0x2e1c12);
  pen.lineWidth = 0.014;
  for (let link = y + 0.33, i = 0; link < height - BEAM; link += 0.045, i++) {
    pen.beginPath();
    pen.ellipse(x, link + 0.02, i % 2 ? 0.006 : 0.017, 0.028, 0, 0, Math.PI * 2);
    pen.stroke();
  }
  shadowed(pen, sharpness, 0.12, 0.05, -0.05, () => {
    const roof = pen.createLinearGradient(x - 0.25, 0, x + 0.25, 0);
    roof.addColorStop(0, "#a8743f");
    roof.addColorStop(0.45, css(DARK_OAK));
    roof.addColorStop(1, "#3a2010");
    pen.fillStyle = roof;
    pen.beginPath();
    pen.moveTo(x - 0.26, y + up - 0.01);
    pen.lineTo(x + 0.26, y + up - 0.01);
    pen.lineTo(x + 0.08, y + up + 0.13);
    pen.lineTo(x + 0.05, y + up + 0.18);
    pen.lineTo(x - 0.05, y + up + 0.18);
    pen.lineTo(x - 0.08, y + up + 0.13);
    pen.closePath();
    pen.fill();
  });
  drawMica(pen, x, y, [0xc9a467, 0xa87f45, 0x8a6434]);
  for (const bx of [-half, -0.0175, half - 0.035]) drawBoard(pen, x + bx, y - down, 0.035, up + down, DARK_OAK, random, 0.006);
  for (const by of [-down, 0.045, up - 0.03]) drawBoard(pen, x - half, y + by, half * 2, 0.035, DARK_OAK, random, 0.006);
}

/** The lantern's amber panes. */
function drawMica(pen: Pen, x: number, y: number, [inner, middle, outer]: [number, number, number]) {
  const { half, up, down } = LANTERN;
  const mica = pen.createRadialGradient(x, y - 0.03, 0, x, y - 0.03, 0.25);
  mica.addColorStop(0, css(inner));
  mica.addColorStop(0.5, css(middle));
  mica.addColorStop(1, css(outer));
  pen.fillStyle = mica;
  pen.fillRect(x - half, y - down, half * 2, up + down);
}

/** The lantern's panes when it's on, to go over it. */
export function paintLanternLight(height: number, sharpness: number): Sprite {
  const random = seeded(53);
  const { x, y } = lanternPlace(height);
  const { half, up, down } = LANTERN;
  return paint({ left: x - half, right: x + half, bottom: y - down, top: y + up }, sharpness, (pen) => {
    drawMica(pen, x, y, [0xfffbe0, 0xffe49a, 0xf3a94c]);
    for (const bx of [-half, -0.0175, half - 0.035]) drawBoard(pen, x + bx, y - down, 0.035, up + down, DARK_OAK, random, 0.006);
    for (const by of [-down, 0.045, up - 0.03]) drawBoard(pen, x - half, y + by, half * 2, 0.035, DARK_OAK, random, 0.006);
  });
}

function drawSwitchPlate(pen: Pen, sharpness: number) {
  const { x, y } = SWITCH;
  shadowed(pen, sharpness, 0.05, 0.015, -0.02, () => {
    const brass = pen.createLinearGradient(x - 0.09, y + 0.15, x + 0.09, y - 0.15);
    brass.addColorStop(0, "#ffe9ad");
    brass.addColorStop(0.4, css(BRASS));
    brass.addColorStop(1, "#7a5118");
    pen.fillStyle = brass;
    pen.beginPath();
    pen.roundRect(x - 0.09, y - 0.15, 0.18, 0.3, 0.018);
    pen.fill();
  });
  pen.fillStyle = css(0x3a2410);
  pen.fillRect(x - 0.022, y - 0.045, 0.044, 0.09);
  for (const sy of [-0.11, 0.11]) {
    pen.beginPath();
    pen.arc(x, y + sy, 0.013, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = css(0xffe9ad);
    pen.lineWidth = 0.004;
    pen.beginPath();
    pen.moveTo(x - 0.008, y + sy - 0.005);
    pen.lineTo(x + 0.008, y + sy + 0.005);
    pen.stroke();
  }
}

/** The switch's lever, pointing up from 0, 0. */
export function paintLever(sharpness: number): Sprite {
  return paint({ left: -0.03, right: 0.03, bottom: -0.02, top: 0.1 }, sharpness, (pen) => {
    const ivory = pen.createLinearGradient(-0.02, 0, 0.02, 0);
    ivory.addColorStop(0, "#fffdf2");
    ivory.addColorStop(0.6, "#eadcb6");
    ivory.addColorStop(1, "#9c8658");
    pen.fillStyle = ivory;
    pen.beginPath();
    pen.roundRect(-0.017, -0.015, 0.034, 0.105, 0.014);
    pen.fill();
  });
}

/** Red velvet over the tree's stand, trimmed with white fur. */
export function paintCover(sharpness: number): Sprite {
  const random = seeded(61);
  const [half, high, neck] = [1.86, 1.0, 0.3];
  return paint({ left: -2.1, right: 2.1, bottom: -BELOW_FLOOR, top: high + 0.15 }, sharpness, (pen) => {
    pen.save();
    pen.scale(1, 0.12);
    const ground = pen.createRadialGradient(0, 0, 1.2, 0, 0, 2.08);
    ground.addColorStop(0, css(0x1c0d0a, 0.65));
    ground.addColorStop(1, css(0x1c0d0a, 0));
    pen.fillStyle = ground;
    pen.fillRect(-2.1, -2, 4.2, 4);
    pen.restore();

    // Each fold runs from the neck to the hem, from shadow to a lit ridge and back.
    const slices = 220;
    const folds = 13;
    const at = (t: number, down: number) => {
      const side = t * 2 - 1;
      const spread = neck + (half - neck) * down ** 0.72;
      return { x: side * spread + 0.02 * Math.sin(t * 30) * down, y: high * (1 - down ** 1.7) + 0.05 * down * Math.cos(side * 1.5) };
    };
    for (let i = 0; i < slices; i++) {
      const t = i / slices;
      const fold = (t * folds + 0.25 * Math.sin(t * 17)) % 1;
      const ridge = Math.sin(Math.PI * fold ** 0.8);
      const round = Math.sqrt(Math.max(0, 1 - ((t - 0.42) * 1.75) ** 2));
      const color = mix(mix(0x4a0a14, 0xb71f28, ridge * (0.45 + 0.55 * round)), 0xf0705a, Math.max(0, 1 - Math.abs(fold - 0.4) / 0.13) * 0.42 * round);
      pen.fillStyle = css(color);
      pen.beginPath();
      for (let s = 0; s <= 16; s++) pen.lineTo(at(t, s / 16).x, at(t, s / 16).y);
      for (let s = 16; s >= 0; s--) pen.lineTo(at(t + 1.7 / slices, s / 16).x, at(t + 1.7 / slices, s / 16).y);
      pen.fill();
    }
    drawFur(pen, (t) => ({ x: (t * 2 - 1) * (half + 0.04), y: 0.055 + 0.045 * Math.cos((t * 2 - 1) * 1.5) + 0.012 * Math.sin(t * 40) }), 0.125, 2100, random);
    drawFur(pen, (t) => ({ x: (t * 2 - 1) * (neck + 0.02), y: high - 0.02 + 0.02 * Math.cos((t * 2 - 1) * 1.5) }), 0.07, 420, random);
  });
}

/** A band of white fur along a line, which is given from 0 at its left to 1 at its right. */
function drawFur(pen: Pen, line: (t: number) => { x: number; y: number }, thick: number, hairs: number, random: () => number) {
  pen.strokeStyle = "#cfc6c6";
  pen.lineWidth = thick * 1.5;
  pen.beginPath();
  for (let i = 0; i <= 40; i++) pen.lineTo(line(i / 40).x, line(i / 40).y);
  pen.stroke();
  for (let i = 0; i < hairs; i++) {
    const { x, y } = line(random());
    const up = between(random, -1, 1);
    const angle = Math.PI / 2 + between(random, -1.3, 1.3) + (up < 0 ? Math.PI : 0);
    const long = thick * between(random, 0.35, 0.75);
    const [px, py] = [x, y + up * thick * 0.5];
    const lit = clamp(0.55 + up * 0.45 + between(random, -0.25, 0.25));
    pen.strokeStyle = css(mix(0xaaa3b2, 0xffffff, lit), 0.85);
    pen.lineWidth = between(random, 0.006, 0.016);
    pen.beginPath();
    pen.moveTo(px, py);
    pen.quadraticCurveTo(px + Math.cos(angle) * long * 0.6, py + Math.sin(angle) * long * 0.4, px + Math.cos(angle + 0.4) * long, py + Math.sin(angle + 0.4) * long);
    pen.stroke();
  }
}

const SLAT = 0.34;

export function paintCrateBack(sharpness: number): Sprite {
  const random = seeded(27);
  const { x, width, height } = CRATE;
  const left = x - width / 2;
  const area = { left: left - 0.3, right: left + width + 0.3, bottom: -BELOW_FLOOR, top: height + 0.2 };
  return paint(area, sharpness, (pen) => {
    const ground = pen.createLinearGradient(0, 0.12, 0, -BELOW_FLOOR);
    ground.addColorStop(0, css(0x1c0d0a, 0));
    ground.addColorStop(1, css(0x1c0d0a, 0.55));
    pen.fillStyle = ground;
    pen.fillRect(left - 0.2, -BELOW_FLOOR, width + 0.4, 0.24);
    drawBoard(pen, left, 0, width, height * 0.48, 0x5a3a26, random);
    drawBoard(pen, left, height * 0.5, width, height * 0.48, 0x69442c, random);
    const inside = pen.createLinearGradient(0, height, 0, 0);
    inside.addColorStop(0, css(0x120a0c, 0.1));
    inside.addColorStop(1, css(0x120a0c, 0.8));
    pen.fillStyle = inside;
    pen.fillRect(left, 0, width, height);
    drawStraw(pen, left + 0.05, left + width - 0.05, 0.2, 130, random);
  });
}

/** The front of the crate: two posts, a board with holly painted on it, and straw sticking out. */
export function paintCrateFront(sharpness: number): Sprite {
  const random = seeded(47);
  const { x, width, height, wall } = CRATE;
  const left = x - width / 2;
  const area = { left: left - 0.25, right: left + width + 0.25, bottom: -BELOW_FLOOR, top: height + 0.15 };
  return paint(area, sharpness, (pen) => {
    drawStraw(pen, left + 0.12, left + width - 0.12, SLAT, 80, random);
    shadowed(pen, sharpness, 0.09, 0.02, 0.03, () => {
      drawBoard(pen, left - wall / 2, -0.04, wall, height + 0.04, 0x9d6d3c, random);
      drawBoard(pen, left + width - wall / 2, -0.04, wall, height + 0.04, 0x8c5f35, random);
      drawBoard(pen, left - wall / 2 - 0.02, -0.04, width + wall + 0.04, SLAT + 0.04, 0xb78149, random);
    });
    for (const nail of [left + 0.02, left + width - 0.02]) {
      for (const y of [0.05, 0.25]) {
        pen.fillStyle = css(0x2a1c1a, 0.9);
        pen.beginPath();
        pen.arc(nail, y, 0.017, 0, Math.PI * 2);
        pen.fill();
        pen.fillStyle = css(0xffe7b8, 0.7);
        pen.beginPath();
        pen.arc(nail - 0.005, y + 0.006, 0.006, 0, Math.PI * 2);
        pen.fill();
      }
    }
    for (const side of [-1, 1]) drawHolly(pen, x, 0.13, 0.34, side * 0.22 + (side < 0 ? Math.PI : 0), side < 0 ? 0x3d7449 : 0x336440);
    for (const [bx, by] of [[-0.045, 0.11], [0.05, 0.12], [0, 0.175]] as const) drawBerry(pen, x + bx, by, 0.042);
  });
}

/** A holly leaf, `long` metres from its stem to its point. */
export function drawHolly(pen: Pen, x: number, y: number, long: number, angle: number, color: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  pen.scale(long, long);
  pen.beginPath();
  pen.moveTo(0.04, 0);
  for (let i = 0; i < 4; i++) pen.quadraticCurveTo(0.17 + i * 0.2, 0.08, 0.24 + i * 0.2, 0.25 - i * 0.05);
  pen.quadraticCurveTo(0.92, 0.04, 1, 0);
  for (let i = 3; i >= 0; i--) pen.quadraticCurveTo(0.31 + i * 0.2, -0.08, 0.24 + i * 0.2, -0.25 + i * 0.05);
  pen.quadraticCurveTo(0.12, -0.06, 0.04, 0);
  pen.fillStyle = css(color);
  pen.fill();
  pen.strokeStyle = css(mix(color, 0xffffff, 0.45), 0.8);
  pen.lineWidth = 0.025;
  pen.beginPath();
  pen.moveTo(0.06, 0);
  pen.lineTo(0.94, 0);
  pen.stroke();
  pen.restore();
}

/** Curls of packing straw. */
function drawStraw(pen: Pen, left: number, right: number, y: number, count: number, random: () => number) {
  for (let i = 0; i < count; i++) {
    const x = between(random, left, right);
    const lean = between(random, -0.14, 0.14);
    pen.strokeStyle = css(mix(0x9a6f35, 0xf3d791, random()), 0.85);
    pen.lineWidth = between(random, 0.007, 0.014);
    pen.beginPath();
    pen.moveTo(x, y - 0.08);
    pen.quadraticCurveTo(x + lean * 0.2, y + between(random, 0, 0.1), clamp(x + lean, left, right), y + between(random, -0.02, 0.1));
    pen.stroke();
  }
}

/** Darker edges, which draw the eye to the tree. */
export function paintVignette(screen: Screen): Sprite {
  const { left, right, top } = screen;
  return paint(screenArea(screen), 24, (pen) => {
    pen.translate((left + right) / 2, top / 2);
    pen.scale((right - left) / 2, (top + BELOW_FLOOR) / 2);
    const edge = pen.createRadialGradient(0.1, -0.1, 0.9, 0.05, -0.05, 1.6);
    edge.addColorStop(0, css(0x1a0c10, 0));
    edge.addColorStop(1, css(0x1a0c10, 0.5));
    pen.fillStyle = edge;
    pen.fillRect(-1.1, -1.1, 2.2, 2.2);
  });
}

/** The weave of a canvas, to lay over the whole picture. It repeats at its edges. */
export function paintWeave(): HTMLCanvasElement {
  const random = seeded(5);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  const image = pen.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const thread = Math.sin((x * Math.PI) / 2) * 2 * ((y >> 1) % 2 ? 1 : -1) + Math.sin((y * Math.PI) / 2) * 2;
      const value = 246 + thread + (random() - 0.5) * 15;
      image.data.set([value, value, value * 0.985, 255], (y * 256 + x) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}
