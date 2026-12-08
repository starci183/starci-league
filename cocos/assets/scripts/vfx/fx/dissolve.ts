// Dissolve (docs/VFX.md section 11): a sprite erodes along procedural noise with a thin bright burning edge, driven 0..1 by
// code. For anything that breaks or fades away (a shield breaking, roots withdrawing, a crowd control shattering). Without the
// effect it falls back to a plain fade of the sprite's opacity.
import type { Sprite, UIOpacity } from "cc";
import { fxMaterial, hexColor, setFx, useMaterial } from "./materials";

export interface Dissolver {
  /** 0 = whole, 1 = gone. */
  set: (amount: number) => void;
  /** True when the shader runs (false = opacity fallback). */
  shader: boolean;
}

/**
 * Makes `sprite` dissolvable. `edge` is the burning edge colour, `width` its width in noise units (0.04..0.15), `scale` the
 * noise grain (higher = finer bites). `op` is the opacity the fallback fades.
 */
export const dissolver = (sprite: Sprite, op: UIOpacity | null, o: { edge?: number; width?: number; scale?: number; additive?: boolean } = {}): Dissolver => {
  const seed = Math.random() * 50;
  const m = fxMaterial("vfx-dissolve", o.additive ?? false, { edgeColor: hexColor(o.edge ?? 0xffd27a), params: [0, o.width ?? 0.08, o.scale ?? 5, seed] });
  if (!m) {
    // call set() after the frame's pose: it scales the opacity the pose just set
    return { shader: false, set: (a) => op && (op.opacity = Math.round(op.opacity * (1 - Math.max(0, Math.min(1, a))))) };
  }
  useMaterial(sprite, m);
  const v = [0, o.width ?? 0.08, o.scale ?? 5, seed];
  return {
    shader: true,
    set: (a) => {
      v[0] = Math.max(0, Math.min(1, a));
      setFx(m, "params", v);
    },
  };
};
