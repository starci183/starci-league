// HSL adjust (docs/VFX.md section 11): recolours a sprite like a hue/saturation layer, keeping its painted shape, values
// and alpha. Used where a VFX is replayed in another colour (a reflect or copy skill plays the original skill's VFX back,
// recoloured). The effect is assets/effects/vfx-hsl.effect, loaded through resources/vfx/fx/vfx-hsl.mtl like the others.
// No hero colour lives here: callers pass the shift.
import { Color, gfx, Graphics, Sprite } from "cc";
import { fxMaterial, setFx, useMaterial } from "./materials";

export type Hsl = {
  /** Hue shift in degrees, added to every pixel's hue. */
  hue?: number;
  /** Saturation multiplier (1 = as painted). */
  sat?: number;
  /** Lightness multiplier (1 = as painted). */
  light?: number;
  /** Optional target hue in degrees: every hue is pulled toward it along the short way round the wheel... */
  toward?: number;
  /** ...by this much (0 = a plain shift, 1 = every hue lands on `toward`, saturation and lightness kept). */
  pull?: number;
};

const additiveOf = (sprite: Sprite): boolean =>
  (sprite as unknown as { dstBlendFactor?: number }).dstBlendFactor === gfx.BlendFactor.ONE;

/**
 * Recolours `sprite` by `adj`. The sprite's blend (normal or additive) is kept. Sprites that already run a custom
 * material are left alone (their shader owns the colour). Returns whether the HSL shader runs; false when the effect is not
 * loaded yet or the sprite has its own material, so the caller can fall back.
 */
export const hslAdjust = (sprite: Sprite, adj: Hsl): boolean => {
  if (sprite.customMaterial) return (sprite.customMaterial as unknown as { __hsl?: boolean }).__hsl === true;
  const m = fxMaterial("vfx-hsl", additiveOf(sprite), {
    hsl: [adj.hue ?? 0, adj.sat ?? 1, adj.light ?? 1, 0],
    pull: [adj.toward ?? 0, adj.pull ?? 0, 0, 0],
  });
  if (!m) return false;
  (m as unknown as { __hsl?: boolean }).__hsl = true;
  useMaterial(sprite, m);
  return true;
};

/** The same HSL adjust on one colour, in JS (for vertex colours: Graphics strokes and fills). */
export const hslColor = (c: Color, adj: Hsl): Color => {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let l = (mx + mn) / 2;
  const d = mx - mn;
  let h = 0, s = 0;
  if (d > 1e-5) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  h += (adj.hue ?? 0) / 360;
  const dh = ((((adj.toward ?? 0) / 360 - h + 0.5) % 1) + 1) % 1 - 0.5;
  h += dh * Math.min(1, Math.max(0, adj.pull ?? 0));
  h = ((h % 1) + 1) % 1;
  s = Math.min(1, Math.max(0, s * (adj.sat ?? 1)));
  l = Math.min(1, Math.max(0, l * (adj.light ?? 1)));
  const hue2 = (p: number, q: number, t: number): number => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s < 1e-5) return new Color(l * 255, l * 255, l * 255, c.a);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return new Color(hue2(p, q, h + 1 / 3) * 255, hue2(p, q, h) * 255, hue2(p, q, h - 1 / 3) * 255, c.a);
};

const descOf = (o: object, key: string): PropertyDescriptor | undefined => {
  for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) {
    const d = Object.getOwnPropertyDescriptor(p, key);
    if (d) return d;
  }
  return undefined;
};

/**
 * Procedural VFX draw with Graphics (vertex colours, no texture), so a material cannot recolour them. This hooks the
 * instance's strokeColor / fillColor: every colour the effect sets from now on is HSL-adjusted, and the current ones are
 * converted at once. Effects that redraw each frame are fully recoloured; paths drawn before the hook keep their colour.
 */
export const hslGraphics = (g: Graphics, adj: Hsl): void => {
  const tagged = g as unknown as { __hsl?: boolean };
  if (tagged.__hsl) return;
  tagged.__hsl = true;
  for (const key of ["strokeColor", "fillColor"]) {
    const d = descOf(g, key);
    if (!d?.get || !d.set) continue;
    Object.defineProperty(g, key, {
      configurable: true,
      get(this: Graphics) { return d.get!.call(this); },
      set(this: Graphics, v: Color) { d.set!.call(this, hslColor(v, adj)); },
    });
    (g as unknown as Record<string, Color>)[key] = (d.get.call(g) as Color).clone();
  }
};

export { setFx };
