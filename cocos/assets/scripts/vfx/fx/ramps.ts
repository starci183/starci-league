// Gradient-map ramps per hero (docs/VFX.md section 11): 3 to 5 colours from dark to bright that a greyscale sprite's value is
// mapped onto (fx/gradient.ts, fx/flow.ts). The hexes are copied from art/<id>/style.json (the build does not read art/).
export type Ramp = number[];

/** Malus (art/malus/style.json): bg #12261A, bark #8A5A3C, leaf #8DC04A, apple #D2332A, blossom #F6EEF0, accent #F2B544. */
export const MALUS_RAMPS = {
  /** Amber magic light: bark shadow -> bark -> amber -> warm cream -> white. */
  amber: [0x3a2414, 0x8a5a3c, 0xf2b544, 0xffe6a8, 0xffffff],
  /** Living sap and leaf light: deep forest -> leaf green -> pale green-gold -> near-white. */
  leaf: [0x12261a, 0x4f7a2a, 0x8dc04a, 0xe4f2a0, 0xfffbe6],
  /** Blossom petals: dusky rose -> pink -> blossom white -> white. */
  blossom: [0x6e3448, 0xd98aa6, 0xffb7cf, 0xf6eef0, 0xffffff],
  /** Bark fibre (roots in light): dark bark -> bark -> amber. */
  bark: [0x24160c, 0x5a3a24, 0x8a5a3c, 0xc98a4a, 0xf2b544],
} satisfies Record<string, Ramp>;

/** The ramp stretched or squeezed to exactly 5 stops (the shaders' c0..c4), evenly spaced. */
export const fiveStops = (ramp: Ramp): number[] => {
  if (ramp.length === 5) return ramp;
  const out: number[] = [];
  for (let i = 0; i < 5; i++) {
    const x = (i / 4) * (ramp.length - 1);
    const a = Math.floor(x);
    const b = Math.min(ramp.length - 1, a + 1);
    const t = x - a;
    const ch = (s: number): number => Math.round(((ramp[a] >> s) & 255) * (1 - t) + ((ramp[b] >> s) & 255) * t);
    out.push((ch(16) << 16) | (ch(8) << 8) | ch(0));
  }
  return out;
};
