import { Container, RenderTexture, Sprite, Texture, type Renderer } from "pixi.js";
import type { Rgb } from "./daylight";

/** The light on the room is worked out at a fraction of the screen's sharpness, since it's soft. */
const COARSE = 4;
const SOFT = 64;

export interface Glow {
  x: number;
  y: number;
  /** How far its light goes, in metres. */
  reach: number;
  color: number;
  strength: number;
}

/**
 * The light on the scene. It starts from the colour everything is seen in, which each light
 * brightens around it, and the scene is multiplied by the result.
 */
export class Lighting {
  /** Goes over the scene. */
  readonly shade: Sprite;
  private texture = RenderTexture.create({ width: 1, height: 1 });
  private readonly root = new Container();
  private readonly glows = new Glows(this.root);

  constructor(private readonly renderer: Renderer) {
    this.shade = new Sprite(this.texture);
    this.shade.blendMode = "multiply";
  }

  /** Matches the size of the screen. */
  fit(width: number, height: number) {
    this.texture.destroy(true);
    this.texture = RenderTexture.create({ width: Math.ceil(width / COARSE), height: Math.ceil(height / COARSE) });
    this.shade.texture = this.texture;
    this.shade.scale.set(COARSE);
  }

  /** Puts the scene's 0, 0 at a place on the screen, with `scale` pixels to a metre. */
  aim(x: number, y: number, scale: number) {
    this.root.scale.set(scale / COARSE, -scale / COARSE);
    this.root.position.set(x / COARSE, y / COARSE);
  }

  draw(base: Rgb, glows: Glow[]) {
    this.glows.draw(glows);
    this.renderer.render({ container: this.root, target: this.texture, clear: true, clearColor: [...base, 1] });
  }
}

/** Soft round lights, which add to what's under them. */
export class Glows {
  private readonly sprites: Sprite[] = [];
  private readonly soft = softTexture();

  constructor(private readonly parent: Container) {}

  draw(glows: Glow[]) {
    while (this.sprites.length < glows.length) {
      const sprite = new Sprite(this.soft);
      sprite.anchor.set(0.5);
      sprite.blendMode = "add";
      this.sprites.push(this.parent.addChild(sprite));
    }
    this.sprites.forEach((sprite, i) => {
      const glow = glows[i];
      sprite.visible = glow !== undefined;
      if (!glow) return;
      sprite.position.set(glow.x, glow.y);
      sprite.scale.set(glow.reach / SOFT);
      sprite.tint = glow.color;
      sprite.alpha = Math.min(glow.strength, 1);
    });
  }
}

/** A white disc that fades away evenly to its edge. */
function softTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SOFT * 2;
  const context = canvas.getContext("2d")!;
  const fade = context.createRadialGradient(SOFT, SOFT, 0, SOFT, SOFT, SOFT);
  for (let i = 0; i <= 10; i++) fade.addColorStop(i / 10, `rgba(255, 255, 255, ${(1 - i / 10) ** 2 * (1 + (2 * i) / 10)})`);
  context.fillStyle = fade;
  context.fillRect(0, 0, SOFT * 2, SOFT * 2);
  return Texture.from(canvas);
}
