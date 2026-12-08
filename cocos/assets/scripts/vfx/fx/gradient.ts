// Gradient map (docs/VFX.md section 11): a greyscale painted sprite takes its colours from a hero ramp (fx/ramps.ts) by value,
// so one painted petal, mote or streak serves every hero and every tint. Without the effect the sprite is tinted with the
// ramp's middle-bright stop (a plain multiply), which keeps it readable.
import type { Sprite } from "cc";
import { fxMaterial, hexColor, setFx, useMaterial } from "./materials";
import { fiveStops, type Ramp } from "./ramps";

/** Colours a greyscale sprite by `ramp`; `gain` lifts the values (1 = as painted). Returns whether the shader runs. */
export const gradientMap = (sprite: Sprite, ramp: Ramp, additive = true, gain = 1): boolean => {
  const stops = fiveStops(ramp);
  const props: Record<string, ReturnType<typeof hexColor> | number[]> = { params: [gain, 0, 0, 0] };
  stops.forEach((c, i) => (props[`c${i}`] = hexColor(c)));
  const m = fxMaterial("vfx-gradient", additive, props);
  if (!m) {
    sprite.color = hexColor(stops[3]);
    return false;
  }
  useMaterial(sprite, m);
  return true;
};

export { setFx };
