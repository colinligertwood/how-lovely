import { Container, type Sprite } from "pixi.js";
import type { Cat } from "./cat";
import { ARMCHAIR } from "./layout";
import { around, css, mix, paint, type Pen } from "./paint";
import { between, seeded } from "./random";
import { drawLine, drawOval, shadowed } from "./strokes";

const FUR = 0xd98a3d;
const STRIPE = 0x9c5520;
const PALE = 0xffe9c8;

/** Short hairs inside an ellipse, which lie the way `lean` says. */
function drawFur(pen: Pen, [x, y, wide, high]: readonly number[], count: number, random: () => number, lean: (dx: number, dy: number) => number) {
  for (let i = 0; i < count; i++) {
    const [angle, far] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.98];
    const [dx, dy] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const way = lean(dx, dy) + between(random, -0.3, 0.3);
    const long = between(random, 0.018, 0.042);
    // Lit from above and from the fire at the right.
    const light = dy * 0.6 + dx * 0.25 + between(random, -0.35, 0.35);
    pen.strokeStyle = css(light > 0 ? mix(FUR, 0xffe0a4, light) : mix(FUR, 0x7a3c16, -light), 0.6);
    pen.lineWidth = between(random, 0.004, 0.008);
    pen.beginPath();
    pen.moveTo(x! + dx * wide!, y! + dy * high!);
    pen.lineTo(x! + dx * wide! + Math.cos(way) * long, y! + dy * high! + Math.sin(way) * long);
    pen.stroke();
  }
}

/** A ginger cat, curled up around 0, 0, in the parts that move by themselves. */
export class CatPicture {
  /** Everything, at the armchair's size. */
  readonly shape = new Container({ scale: ARMCHAIR.size });
  private readonly body = new Container();
  private readonly tail = new Container();
  private readonly head = new Container();
  private readonly ears: Container[];
  private readonly shut: Sprite;
  private readonly open = new Container();
  private readonly pupils = new Container();

  /** `scale` is in pixels per metre. */
  constructor(scale: number) {
    const sharpness = scale * ARMCHAIR.size;
    const random = seeded(71);
    const piece = (reach: number, draw: (pen: Pen) => void) => paint(around(reach), sharpness, draw);
    this.body.addChild(
      piece(0.45, (pen) => {
        shadowed(pen, sharpness, 0.09, 0.01, -0.02, () => drawOval(pen, FUR, -0.02, 0.15, 0.29, 0.17));
        const shade = pen.createLinearGradient(0, 0.32, 0, -0.02);
        shade.addColorStop(0, css(0xffd89a, 0.45));
        shade.addColorStop(0.5, css(0xffd89a, 0));
        shade.addColorStop(1, css(0x4a1f0c, 0.6));
        pen.fillStyle = shade;
        pen.beginPath();
        pen.ellipse(-0.02, 0.15, 0.29, 0.17, 0, 0, Math.PI * 2);
        pen.fill();
        drawFur(pen, [-0.02, 0.15, 0.285, 0.165], 700, random, (dx) => Math.PI + dx * 0.9);
        for (const x of [-0.22, -0.155, -0.09, -0.025, 0.04]) {
          const top = 0.15 + 0.168 * Math.sqrt(1 - ((x + 0.02) / 0.29) ** 2);
          drawLine(pen, `M${x} ${top} Q${x - 0.055} ${top - 0.07} ${x - 0.03} ${top - 0.15}`, STRIPE, 0.019, 0.8);
          drawLine(pen, `M${x + 0.004} ${top - 0.005} Q${x - 0.045} ${top - 0.07} ${x - 0.026} ${top - 0.12}`, 0x6e3510, 0.006, 0.6);
        }
        // The haunch, and a front paw tucked under the chin.
        drawLine(pen, "M-.2 .06 C-.2 .19 -.05 .21 -.01 .07", 0x7a3c16, 0.009, 0.65);
        drawOval(pen, PALE, 0.16, 0.035, 0.065, 0.032);
        for (const x of [0.185, 0.205]) drawLine(pen, `M${x} .02 L${x + 0.006} .038`, 0x8a5a34, 0.005);
        drawFur(pen, [-0.02, 0.15, 0.285, 0.165], 220, random, (dx) => Math.PI + dx * 0.9);
      }),
    );
    this.tail.position.set(-0.27, 0.1);
    this.tail.addChild(
      piece(0.45, (pen) => {
        const tail = "M0 0 C.03 -.11 .22 -.08 .37 -.06";
        drawLine(pen, tail, 0x7a3c16, 0.083);
        drawLine(pen, tail, FUR, 0.074);
        for (let i = 1; i < 7; i++) {
          const t = i / 7;
          const x = 3 * t * (1 - t) ** 2 * 0.03 + 3 * t * t * (1 - t) * 0.22 + t ** 3 * 0.37;
          const y = 3 * t * (1 - t) ** 2 * -0.11 + 3 * t * t * (1 - t) * -0.08 + t ** 3 * -0.06;
          drawLine(pen, `M${x - 0.004} ${y + 0.033} Q${x + 0.012} ${y} ${x - 0.004} ${y - 0.033}`, STRIPE, 0.014, 0.85);
        }
        drawOval(pen, PALE, 0.375, -0.06, 0.034, 0.033);
        for (let i = 0; i < 90; i++) {
          const x = between(random, 0.02, 0.38);
          const y = -0.07 * Math.min(x / 0.09, 1) + between(random, -0.03, 0.035);
          drawLine(pen, `M${x} ${y} l.022 ${between(random, -0.006, 0.01)}`, random() < 0.6 ? 0xffd08a : 0x8a4a1c, 0.005, 0.5);
        }
      }),
    );
    this.ears = [-1, 1].map((side) => {
      const ear = new Container();
      ear.position.set(side * 0.075, 0.055);
      ear.addChild(
        piece(0.12, (pen) => {
          const outline = (size: number) => new Path2D(`M${-0.044 * size} 0 Q${side * 0.004} ${0.07 * size} ${side * 0.02} ${0.102 * size} Q${side * 0.036} ${0.05 * size} ${0.044 * size} 0 Z`);
          pen.fillStyle = css(mix(FUR, 0x7a3c16, 0.25));
          pen.fill(outline(1));
          pen.fillStyle = css(0xe8a08a);
          pen.fill(outline(0.62));
          drawLine(pen, `M${side * -0.012} .004 L${side * 0.012} .05 M${side * 0.006} 0 L${side * 0.016} .044`, PALE, 0.004, 0.8);
        }),
      );
      return ear;
    });
    const face = piece(0.24, (pen) => {
      drawOval(pen, 0x5e2c10, 0, -0.006, 0.133, 0.112, 0.75);
      drawOval(pen, FUR, 0, 0, 0.125, 0.105);
      drawFur(pen, [0, 0, 0.122, 0.102], 260, random, (dx, dy) => Math.atan2(dy + 0.2, dx));
      // An M on its forehead, and stripes on its cheeks.
      drawLine(pen, "M-.04 .092 L-.03 .055 M-.012 .1 L-.006 .058 M.02 .1 L.016 .058 M.046 .09 L.038 .055", STRIPE, 0.01, 0.85);
      drawLine(pen, "M-.12 .012 L-.086 .004 M-.112 -.024 L-.082 -.022 M.12 .012 L.09 .004 M.114 -.024 L.086 -.022", STRIPE, 0.008, 0.75);
      drawOval(pen, PALE, -0.022, -0.042, 0.037, 0.028);
      drawOval(pen, PALE, 0.032, -0.042, 0.037, 0.028);
      drawOval(pen, PALE, 0.005, -0.068, 0.03, 0.022);
      pen.fillStyle = css(0xc2606a);
      pen.fill(new Path2D("M-.009 -.016 L.019 -.016 Q.012 -.031 .005 -.032 Q-.002 -.031 -.009 -.016 Z"));
      drawLine(pen, "M.005 -.032 L.005 -.042 M-.016 -.049 Q-.004 -.056 .005 -.042 Q.014 -.056 .026 -.049", 0x6a3420, 0.0045);
      for (const side of [-1, 1]) {
        for (const lift of [0.018, -0.004, -0.026]) drawLine(pen, `M${0.005 + side * 0.04} -.04 Q${side * 0.12} ${-0.034 + lift} ${side * 0.19} ${-0.05 + lift * 1.7}`, 0xfff8ea, 0.0032, 0.85);
      }
    });
    this.shut = piece(0.12, (pen) => drawLine(pen, "M-.074 .014 Q-.046 -.012 -.02 .01 M.03 .01 Q.056 -.012 .084 .014", 0x4a2a16, 0.008));
    this.pupils.addChild(
      piece(0.12, (pen) => {
        for (const x of [-0.05, 0.05]) {
          drawOval(pen, 0x14100c, x, 0, 0.012, 0.021);
          drawOval(pen, 0xffffff, x - 0.006, 0.01, 0.005);
        }
      }),
    );
    // Halfway between its eyes, so that they widen evenly.
    this.open.position.set(0.005, 0.012);
    this.open.addChild(
      piece(0.12, (pen) => {
        for (const x of [-0.05, 0.05]) {
          drawOval(pen, 0x3a2010, x, 0, 0.031, 0.028);
          drawOval(pen, 0xb9c44e, x, 0, 0.026, 0.024);
          drawOval(pen, 0xf0e88a, x, -0.007, 0.018, 0.013);
        }
      }),
      this.pupils,
    );
    this.head.addChild(...this.ears, face, this.shut, this.open);
    this.shape.addChild(this.body, this.head, this.tail);
  }

  draw({ head, fright, look, height, breath, ears, ear: turned, eyes }: Cat, x: number, y: number) {
    this.shape.position.set(x, y + height);
    this.body.scale.set(1 - 0.12 * fright, 1 + 0.03 * breath * (1 - head) + 0.35 * fright);
    this.head.position.set(0.2 - 0.04 * head, 0.14 + 0.01 * breath * (1 - head) + 0.15 * head + 0.08 * fright);
    this.head.rotation = -0.22 * (1 - head) - 0.12 * look * head;
    this.ears.forEach((ear, i) => {
      const side = i === 0 ? -1 : 1;
      const turn = Math.max(turned * side, 0);
      // A turned ear leans out, and is seen from its side.
      ear.rotation = 0.5 * ears * (i === 0 ? 1 : -0.6) - 0.55 * turn * side;
      ear.scale.x = 1 - 0.35 * turn;
      ear.scale.y = 1 + 0.25 * fright;
    });
    this.shut.visible = eyes < 0.15;
    this.open.visible = !this.shut.visible;
    this.open.scale.set(1 + 0.3 * fright, eyes * (1 + 0.3 * fright));
    this.pupils.position.x = 0.012 * look;
    this.tail.scale.y = 1 + 0.8 * fright;
    this.tail.rotation = 0.1 * head * Math.sin(breath * 3);
  }
}
