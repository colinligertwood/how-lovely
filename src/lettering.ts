import type { Pen } from "./paint";

/**
 * The strokes of a script in the manner of 1940s advertisements, with letters 1 high and tall
 * ones about 2. Each starts where the one before it ended, 0.3 above the line, or about
 * 0.85 after an "o" or a "w".
 */
const LETTERS: Record<string, { wide: number; strokes: string }> = {
  C: { wide: 1.6, strokes: "M1.2 1.62 C1.22 1.45 1.5 1.45 1.52 1.72 C1.54 1.95 1.35 2.1 1.1 2.1 C.5 2.1 .1 1.5 .1 .9 C.1 .35 .4 0 .85 0 C1.2 0 1.45 .12 1.6 .3" },
  T: { wide: 1.32, strokes: "M.05 1.62 C-.02 1.95 .3 2.12 .7 2.04 C1.15 1.95 1.5 1.9 1.95 2.16 M1.05 1.98 C1 1.3 1 .85 .88 .42 C.8 .1 .55 -.04 .32 .1" },
  a: {
    wide: 1.36,
    strokes: "M0 .3 C.06 .34 .1 .4 .15 .48 M.8 .8 C.74 .94 .64 1 .5 1 C.28 1 .14 .76 .14 .48 C.14 .2 .26 0 .44 0 C.64 0 .76 .26 .82 .5 M.82 1 L.82 .35 C.82 .1 .92 0 1.04 0 C1.2 0 1.28 .14 1.36 .3",
  },
  c: { wide: 1.05, strokes: "M0 .3 C.06 .34 .12 .4 .18 .5 M.92 .78 C.94 .92 .86 1 .72 1 C.35 1 .18 .75 .18 .48 C.18 .18 .35 0 .6 0 C.82 0 .95 .12 1.05 .3" },
  h: {
    wide: 1.38,
    strokes: "M0 .3 C.35 .7 .62 1.5 .55 1.95 C.5 2.2 .25 2.15 .25 1.75 L.25 0 M.25 .4 C.35 .8 .5 1 .66 1 C.84 1 .86 .8 .86 .6 L.86 .35 C.86 .1 .96 0 1.08 0 C1.22 0 1.3 .14 1.38 .3",
  },
  i: { wide: 0.88, strokes: "M0 .3 C.12 .5 .22 .8 .28 1 L.28 .35 C.28 .1 .4 0 .52 0 C.68 0 .78 .12 .88 .3" },
  k: {
    wide: 1.18,
    strokes: "M0 .3 C.35 .7 .62 1.5 .55 1.95 C.5 2.2 .25 2.15 .25 1.75 L.25 0 M.25 .45 C.35 .85 .55 1 .7 1 C.92 1 .92 .65 .7 .56 C.6 .52 .45 .52 .36 .52 M.5 .53 C.72 .48 .62 0 .9 0 C1.02 0 1.1 .14 1.18 .3",
  },
  l: { wide: 0.95, strokes: "M0 .3 C.35 .7 .62 1.5 .55 1.95 C.5 2.2 .25 2.15 .25 1.75 L.25 .4 C.25 .1 .4 0 .55 0 C.72 0 .85 .12 .95 .3" },
  o: { wide: 1.08, strokes: "M.5 1 C.28 1 .14 .76 .14 .5 C.14 .22 .28 0 .5 0 C.74 0 .88 .24 .88 .5 C.88 .76 .72 1 .5 1 C.6 .84 .85 .78 1.08 .86" },
  r: { wide: 1.2, strokes: "M0 .3 C.1 .5 .2 .85 .24 1.15 C.3 .98 .5 .95 .7 .95 C.76 .95 .7 .75 .68 .4 C.67 .12 .78 0 .9 0 C1.04 0 1.12 .14 1.2 .3" },
  s: { wide: 1, strokes: "M0 .3 C.2 .5 .38 .85 .44 1.12 C.46 .8 .8 .6 .8 .3 C.8 .08 .6 0 .42 0 C.28 0 .18 .06 .14 .18 M.5 0 C.75 0 .9 .12 1 .3" },
  t: { wide: 0.9, strokes: "M0 .3 C.12 .6 .25 1 .3 1.6 L.3 .38 C.3 .1 .42 0 .55 0 C.7 0 .82 .12 .9 .3 M.02 1.08 L.68 1.08" },
  u: { wide: 1.4, strokes: "M0 .86 C.08 .86 .16 .92 .2 1 L.2 .4 C.2 .12 .32 0 .48 0 C.7 0 .82 .3 .86 .6 M.86 1 L.86 .35 C.86 .1 .96 0 1.08 0 C1.24 0 1.32 .14 1.4 .3" },
  H: {
    wide: 1.62,
    strokes: "M.1 1.72 C.12 2.02 .46 2.1 .5 1.78 C.56 1.3 .5 .6 .4 .2 C.34 0 .12 -.04 .04 .14 M1.5 2.1 C1.24 1.92 1.16 .9 1.2 .4 C1.22 .1 1.34 0 1.46 0 C1.58 0 1.64 .08 1.7 .2 M.26 .98 C.6 1.16 .95 .9 1.34 1.1",
  },
  w: { wide: 1.6, strokes: "M0 .86 C.08 .86 .16 .94 .2 1 C.22 .7 .14 0 .44 0 C.7 0 .76 .4 .78 .95 C.78 .4 .82 0 1.06 0 C1.32 0 1.44 .5 1.38 1 C1.42 .86 1.5 .82 1.62 .86" },
  v: { wide: 1.1, strokes: "M0 .86 C.08 .86 .14 1 .24 1 C.42 1 .36 0 .58 0 C.8 0 .98 .55 .92 1 C.95 .88 1 .84 1.1 .8" },
  e: { wide: 1, strokes: "M0 .8 C.06 .6 .1 .46 .24 .46 C.62 .46 .8 .64 .76 .82 C.73 .96 .6 1 .5 1 C.28 1 .14 .74 .14 .46 C.14 .16 .3 0 .54 0 C.78 0 .9 .14 1 .3" },
  y: {
    wide: 1.12,
    strokes: "M0 .3 C.1 .5 .18 .8 .22 1 L.22 .5 C.22 .2 .34 .08 .5 .08 C.72 .08 .86 .36 .9 .6 M.9 1 L.88 .1 C.86 -.75 .2 -1.02 -.8 -.98 C-2.8 -.9 -4.6 -.52 -6.6 -.74 C-7.7 -.86 -8.1 -1.22 -7.6 -1.34 C-7.1 -1.44 -6.7 -1.1 -7.1 -.84",
  },
  ".": { wide: 0.4, strokes: "M.16 .1 L.18 .1" },
  " ": { wide: 0.62, strokes: "" },
};
const SLANT = 0.24;

interface Style {
  /** How high an "o" is, in metres. */
  size: number;
  /** The width of the strokes, for letters 1 high. */
  wide: number;
  ink: string | CanvasGradient;
  /** How far it's moved, in metres. */
  dx?: number;
  dy?: number;
  /** The height of the line and its slope, at a distance from the middle of the words. */
  at?: (x: number) => { y: number; turn: number };
}

/** How long some words are, for letters 1 high. */
export const lengthOf = (words: string) => [...words].reduce((sum, letter) => sum + LETTERS[letter]!.wide, 0);

/** Writes some words with their middle at 0. An "i" is dotted with a star. */
export function write(pen: Pen, words: string, { size, wide, ink, dx = 0, dy = 0, at = () => ({ y: 0, turn: 0 }) }: Style) {
  let x = -(lengthOf(words) * size) / 2;
  for (const letter of words) {
    const { wide: advance, strokes } = LETTERS[letter]!;
    const { y, turn } = at(x);
    pen.save();
    pen.translate(x + dx, y + dy);
    pen.rotate(turn);
    pen.transform(size, 0, size * SLANT, size, 0, 0);
    pen.strokeStyle = pen.fillStyle = ink;
    pen.lineWidth = wide;
    pen.stroke(new Path2D(strokes));
    if (letter === "i") drawStar(pen, 0.3, 1.55, 0.2 + wide * 0.5);
    pen.restore();
    x += advance * size;
  }
}

/** A star with five points. */
export function drawStar(pen: Pen, x: number, y: number, size: number) {
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const [angle, far] = [Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? size * 0.45 : size];
    pen.lineTo(x + Math.cos(angle) * far, y + Math.sin(angle) * far);
  }
  pen.fill();
}
