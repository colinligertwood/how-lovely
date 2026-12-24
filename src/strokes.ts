import { css, mix, type Pen } from "./paint";
import { between } from "./random";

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
export function shadowed(pen: Pen, sharpness: number, size: number, dx: number, dy: number, draw: () => void) {
  pen.save();
  pen.shadowColor = "rgba(40, 20, 14, 0.6)";
  pen.shadowBlur = size * sharpness;
  pen.shadowOffsetX = dx * sharpness;
  pen.shadowOffsetY = -dy * sharpness;
  draw();
  pen.restore();
}

/** A rectangle, from its bottom left corner. */
export type Box = readonly [x: number, y: number, width: number, height: number];

interface Look {
  /** How many brush strokes are laid over the colour, and which way they go, in radians. */
  strokes?: number;
  angle?: number;
  /** How strong the light is at the top left, and the shadow at the bottom right. */
  light?: number;
  dark?: number;
}

/** Paints a rounded thing: its colour, brush strokes over it, and light from above and to the left. `box` is around the path. */
export function drawForm(pen: Pen, path: Path2D, color: number, [x, y, width, height]: Box, random: () => number, look: Look = {}) {
  const { strokes = 40, angle = 0.4, light = 0.34, dark = 0.5 } = look;
  pen.save();
  pen.fillStyle = css(color);
  pen.fill(path);
  pen.clip(path);
  const size = Math.max(width, height);
  for (let i = 0; i < strokes; i++) {
    const [px, py] = [x + random() * width, y + random() * height];
    const [lean, long] = [angle + between(random, -0.35, 0.35), size * between(random, 0.08, 0.26)];
    pen.strokeStyle = css(mix(color, [0xfff0d0, 0x1c0f14, 0xd9a066][i % 3]!, 0.4), between(random, 0.08, 0.26));
    pen.lineWidth = size * between(random, 0.012, 0.045);
    pen.beginPath();
    pen.moveTo(px, py);
    pen.lineTo(px + Math.cos(lean) * long, py + Math.sin(lean) * long);
    pen.stroke();
  }
  const form = pen.createLinearGradient(x, y + height, x + width, y);
  form.addColorStop(0, css(0xfff2d0, light));
  form.addColorStop(0.42, css(0xfff2d0, 0));
  form.addColorStop(0.55, css(0x1a0c10, 0));
  form.addColorStop(1, css(0x1a0c10, dark));
  pen.fillStyle = form;
  pen.fillRect(x, y, width, height);
  pen.restore();
}

/** Draws only inside a path. */
export function inside(pen: Pen, path: Path2D, draw: () => void) {
  pen.save();
  pen.clip(path);
  draw();
  pen.restore();
}

/** A line along an SVG path. */
export function drawLine(pen: Pen, path: string | Path2D, color: number, width: number, alpha = 1) {
  pen.strokeStyle = css(color, alpha);
  pen.lineWidth = width;
  pen.stroke(typeof path === "string" ? new Path2D(path) : path);
}

export function drawOval(pen: Pen, color: number, x: number, y: number, wide: number, high = wide, alpha = 1) {
  pen.fillStyle = css(color, alpha);
  pen.beginPath();
  pen.ellipse(x, y, wide, high, 0, 0, Math.PI * 2);
  pen.fill();
}

/** A round thing that shines, such as a button, a knob, or a nail's head. */
export function drawBead(pen: Pen, x: number, y: number, size: number, color: number) {
  const bead = pen.createRadialGradient(x - size * 0.35, y + size * 0.4, 0, x, y, size);
  bead.addColorStop(0, css(mix(color, 0xffffff, 0.75)));
  bead.addColorStop(0.35, css(color));
  bead.addColorStop(1, css(mix(color, 0x140a0c, 0.65)));
  pen.fillStyle = bead;
  pen.beginPath();
  pen.arc(x, y, size, 0, Math.PI * 2);
  pen.fill();
}

/** Rows of knitted stitches. `stripe` gives the colour of the wool in a row, or null for the wool that's there already. */
export function drawKnit(pen: Pen, [x, y, width, height]: Box, gauge: number, stripe: (row: number, stitch: number) => number | null = () => null) {
  const rows = Math.ceil(height / gauge);
  pen.lineWidth = gauge * 0.42;
  for (let row = 0; row < rows; row++) {
    for (let stitch = 0; stitch * gauge < width; stitch++) {
      const [px, py] = [x + (stitch + 0.5) * gauge, y + row * gauge];
      const color = stripe(row, stitch);
      const draw = (dy: number) => {
        pen.beginPath();
        pen.moveTo(px - gauge * 0.42, py + gauge * 0.95 + dy);
        pen.lineTo(px, py + dy);
        pen.lineTo(px + gauge * 0.42, py + gauge * 0.95 + dy);
        pen.stroke();
      };
      if (color !== null) {
        pen.lineWidth = gauge * 0.62;
        pen.strokeStyle = css(color);
        draw(0);
        pen.lineWidth = gauge * 0.42;
      }
      pen.strokeStyle = css(0x24120f, 0.2);
      draw(-gauge * 0.22);
      pen.strokeStyle = css(0xfff4dc, 0.16);
      draw(gauge * 0.12);
    }
  }
}

/** A tapering turned post, such as a leg or a candlestick: how wide it is at each height, from its foot. */
export function drawTurned(pen: Pen, x: number, y: number, height: number, widths: readonly number[], color: number) {
  const most = Math.max(...widths);
  const post = new Path2D();
  const at = (i: number) => y + (i / (widths.length - 1)) * height;
  post.moveTo(x - widths[0]!, y);
  for (const side of [-1, 1]) {
    for (let k = 0; k < widths.length; k++) {
      const i = side < 0 ? k : widths.length - 1 - k;
      if (k === 0) {
        post.lineTo(x + side * widths[i]!, at(i));
        continue;
      }
      const before = side < 0 ? i - 1 : i + 1;
      const middle = (at(before) + at(i)) / 2;
      post.bezierCurveTo(x + side * widths[before]!, middle, x + side * widths[i]!, middle, x + side * widths[i]!, at(i));
    }
  }
  post.closePath();
  const round = pen.createLinearGradient(x - most, 0, x + most, 0);
  round.addColorStop(0, css(mix(color, 0x1a0c08, 0.45)));
  round.addColorStop(0.32, css(mix(color, 0xfff0c0, 0.6)));
  round.addColorStop(0.55, css(color));
  round.addColorStop(1, css(mix(color, 0x1a0c08, 0.65)));
  pen.fillStyle = round;
  pen.fill(post);
}
