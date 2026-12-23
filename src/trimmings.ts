import { css, mix, type Pen } from "./paint";

/** A shiny red berry. */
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
