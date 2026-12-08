// Custom sprite shaders of the VFX (docs/VFX.md section 11): the effects live in assets/effects/ (vfx-dissolve, vfx-gradient,
// vfx-flow, vfx-water), each with a "normal" (technique 0) and an "add" (technique 1, additive) technique.
// A build only packs effects that something under resources references, so resources/vfx/fx/<name>.mtl holds one material per
// effect: loadFxEffects() loads them at start and keeps their effects by name. Until they are loaded, or when an effect is
// missing, every helper returns null and its caller falls back to plain sprites: the game never fails on a shader.
import { Color, EffectAsset, Material, resources, Sprite, SpriteFrame, Vec4 } from "cc";

const found = new Map<string, EffectAsset>();
let loading: Promise<void> | null = null;

/** Loads the effects of resources/vfx/fx/*.mtl (once); resolves when they are ready (or failed). */
export const loadFxEffects = (): Promise<void> =>
  (loading ??= new Promise<void>((resolve) => {
    resources.loadDir("vfx/fx", Material, (err) => {
      if (!err) {
        resources.getDirWithPath("vfx/fx", Material).forEach((info) => {
          const m = resources.get(info.path, Material);
          const name = info.path.slice(info.path.lastIndexOf("/") + 1);
          if (m?.effectAsset) found.set(name, m.effectAsset);
        });
      }
      resolve();
    });
  }));

/** The project effect called `name` (its asset name, e.g. "vfx-dissolve"), or null. */
export const effectNamed = (name: string): EffectAsset | null => {
  const hit = found.get(name);
  if (hit) return hit;
  const all = EffectAsset.getAll() as Record<string, EffectAsset>;
  const fx = all[name] ?? Object.values(all).find((e) => e.name === name || e.name.endsWith(`/${name}`)) ?? null;
  if (fx) found.set(name, fx);
  return fx;
};

export type FxProp = number | number[] | Color | Vec4;

/** A new material of effect `name` (additive or normal blend) with `props` set, or null when the effect is missing. */
export const fxMaterial = (name: string, additive: boolean, props: Record<string, FxProp> = {}): Material | null => {
  const effectAsset = effectNamed(name);
  if (!effectAsset) return null;
  try {
    const m = new Material();
    m.initialize({ effectAsset, technique: additive ? 1 : 0 });
    for (const [k, v] of Object.entries(props)) setFx(m, k, v);
    return m;
  } catch {
    return null;
  }
};

/** Sets one uniform; arrays become Vec4, numbers become the x of a Vec4. */
export const setFx = (m: Material, key: string, v: FxProp): void => {
  if (typeof v === "number") m.setProperty(key, new Vec4(v, 0, 0, 0));
  else if (Array.isArray(v)) m.setProperty(key, new Vec4(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0));
  else m.setProperty(key, v);
};

/** Puts a material on a sprite. Its frame leaves the dynamic atlas, so the shader's uv runs 0..1 over the whole picture. */
export const useMaterial = (sprite: Sprite, m: Material): void => {
  const f = sprite.spriteFrame as SpriteFrame | null;
  if (f) f.packable = false;
  sprite.customMaterial = m;
};

/** A colour from 0xRRGGBB. */
export const hexColor = (hex: number, a = 255): Color => new Color((hex >> 16) & 255, (hex >> 8) & 255, hex & 255, a);
