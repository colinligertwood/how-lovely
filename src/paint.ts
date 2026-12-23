import { Sprite, Texture } from "pixi.js";

export type Pen = CanvasRenderingContext2D;

/** A rectangle in metres, with y pointing up. */
export interface Area {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/**
 * Paints an area on a canvas, and returns it as a sprite that sits in the same place. The pen
 * works in metres, with y pointing up. `sharpness` is in pixels per metre.
 */
export function paint(area: Area, sharpness: number, draw: (pen: Pen) => void): Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil((area.right - area.left) * sharpness));
  canvas.height = Math.max(1, Math.ceil((area.top - area.bottom) * sharpness));
  const pen = canvas.getContext("2d")!;
  pen.setTransform(sharpness, 0, 0, -sharpness, -area.left * sharpness, area.top * sharpness);
  pen.lineCap = "round";
  pen.lineJoin = "round";
  draw(pen);
  const sprite = new Sprite(Texture.from(canvas, true));
  sprite.scale.set(1 / sharpness, -1 / sharpness);
  sprite.position.set(area.left, area.top);
  return sprite;
}

export const around = (radius: number): Area => ({ left: -radius, right: radius, bottom: -radius, top: radius });

/** Repeatable random numbers from 0 to 1, so that a repainted picture looks the same. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (random: () => number, least: number, most: number) => least + random() * (most - least);

export const clamp = (value: number, least = 0, most = 1) => Math.min(Math.max(value, least), most);

export function mix(from: number, to: number, amount: number): number {
  const channel = (shift: number) => {
    const [a, b] = [(from >> shift) & 255, (to >> shift) & 255];
    return Math.round(a + (b - a) * clamp(amount)) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

export const css = (color: number, alpha = 1) =>
  `rgba(${(color >> 16) & 255}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

/** A soft round light or shadow that fades to nothing at its edge. */
export function softCircle(sharpness: number, color: number, alpha = 1): Sprite {
  return paint(around(1), sharpness, (pen) => {
    const gradient = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (let i = 0; i <= 10; i++) gradient.addColorStop(i / 10, css(color, alpha * (1 - i / 10) ** 2));
    pen.fillStyle = gradient;
    pen.fillRect(-1, -1, 2, 2);
  });
}
