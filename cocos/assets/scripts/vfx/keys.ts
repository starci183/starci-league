// Every VFX key of a hero, with a Vietnamese label, for the gallery (screens/vfx-gallery.ts): basic attack, P, Q, E, R, then
// the extra keys the hero file registered with a label (a reflect, a hero action, a status tick... see docs/VFX.md).
import type { PluginHost } from "../shared/engine/index";
import { basicKey, extraKeys, hasCustom, skillKey } from "./registry";

export interface VfxKeyInfo {
  key: string;
  hero: string;
  /** "basic" | "p" | "q" | "e" | "r" | the extra key's own name. */
  slot: string;
  label: string;
}

/** The keys of one hero in gallery order. */
export const heroKeys = (host: PluginHost, hero: string): VfxKeyInfo[] => {
  const def = host.heroes.get(hero);
  const out: VfxKeyInfo[] = [{ key: basicKey(hero), hero, slot: "basic", label: "Đánh thường" }];
  out.push({ key: skillKey(hero, "p"), hero, slot: "p", label: "Nội tại" });
  for (const slot of ["Q", "E", "R"] as const) {
    const name = def?.skills[slot].name ?? slot;
    out.push({ key: skillKey(hero, slot), hero, slot: slot.toLowerCase(), label: `${slot} · ${name}` });
  }
  for (const [key, label] of extraKeys(hero)) out.push({ key, hero, slot: key.slice(hero.length + 1), label });
  return out;
};

export { hasCustom };
