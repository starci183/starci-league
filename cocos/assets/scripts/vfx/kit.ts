// THE palette-driven VFX kit (ported from the old game, where it was cut from its reference hero): layered soft light in
// the hero's palette, the same on every hero. Soft multi-layer beams (dark haze -> near-white core), layered orbs, the
// standard impact (core flash, ring, sparks thrown BACK from the blow, dust), charge-up, a bolt with a tail, a ground wave.
// The light / impact / dust of every skill goes through here; a hero's own shapes (crystals, apples, moths...) are drawn in
// its file with the same layers (dark, body, rim, core). Rules: docs/VFX.md.
import type { Graphics, Node } from "cc";
import { burst, emit, over } from "./helpers";
import { angleOf, dist, ease, mix, rand, type Pt } from "./particles";
import { canvas, col, polar, TAU, UP } from "./shape";
import type { Palette } from "./types";

export { canvas, col, polar, seeded, TAU, UP } from "./shape";
export type { Palette } from "./types";

/** A straight strip a..b, `w` wide, rounded at both ends. */
export const strip = (g: Graphics, a: Pt, b: Pt, w: number, c: ReturnType<typeof col>): void => {
  if (w <= 0.2) return;
  const d = angleOf(a, b);
  const nx = (-Math.sin(d) * w) / 2;
  const ny = (Math.cos(d) * w) / 2;
  g.fillColor = c;
  g.moveTo(a.x + nx, a.y + ny);
  g.lineTo(b.x + nx, b.y + ny);
  g.lineTo(b.x - nx, b.y - ny);
  g.lineTo(a.x - nx, a.y - ny);
  g.close();
  g.fill();
  g.circle(a.x, a.y, w / 2);
  g.fill();
  g.circle(b.x, b.y, w / 2);
  g.fill();
};

/** The layers of a beam, outside in: [relative width 0..1, palette colour, opacity]. */
const BEAM: [number, "deep" | "main" | "accent" | "core", number][] = [
  [1, "deep", 0.06],
  [0.77, "deep", 0.09],
  [0.57, "main", 0.14],
  [0.4, "main", 0.3],
  [0.28, "main", 0.6],
  [0.18, "accent", 0.85],
  [0.1, "core", 0.95],
  [0.05, "core", 1],
];

/**
 * A soft energy beam a..b: layers fading outward (thin rim rule: core 1-2 px, soft haze). `width` includes the outermost
 * haze (rule: at most ~40 px on the board, an R may go wider); `alpha` scales every layer.
 */
export const softBeam = (g: Graphics, a: Pt, b: Pt, p: Palette, width: number, alpha = 1): void => {
  for (const [w, k, al] of BEAM) strip(g, a, b, Math.max(1.2, w * width), col(p[k], al * alpha));
};

/** A layered round light at `at` (core + haze), outer radius `r`. */
export const orb = (g: Graphics, at: Pt, p: Palette, r: number, alpha = 1): void => {
  const layers: [number, number, number][] = [
    [1, p.deep, 0.08],
    [0.75, p.main, 0.16],
    [0.5, p.main, 0.4],
    [0.32, p.accent, 0.8],
    [0.18, p.core, 1],
  ];
  for (const [k, c, al] of layers) {
    g.fillColor = col(c, al * alpha);
    g.circle(at.x, at.y, Math.max(1, r * k));
    g.fill();
  }
};

/** Short spinning slivers thrown out; `angle` is usually AWAY from the blow (back toward the attacker's side). */
export const shards = (layer: Node, at: Pt, p: Palette, n: number, speed: [number, number], angle: [number, number] = [0, TAU], size = 18, gravity = -260): Promise<void> =>
  burst(layer, at, n, { color: [p.core, p.accent, p.main, p.deep], kind: "blade", life: [0.22, 0.5], size: [size, size * 0.3], alpha: 1, speed, angle, drag: 2.4, spin: [-14, 14], stretch: 1.1, gravity });

/** Dust or ash leaving the matter, drifting up and spreading. */
export const dust = (layer: Node, at: Pt, p: Palette, n: number, spread: number): Promise<void> =>
  burst(layer, at, n, { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.5, 1.0], size: [6, 1], alpha: 0.9, speed: [20, 110], angle: [UP - 1.1, UP + 1.1], drag: 1.3, gravity: 60, spread });

/**
 * The standard impact: near-white core flash, main-hue glow, a shock ring, sharp sparks thrown back along the blow (when
 * `from` is known), slivers and dust. `k` = weight (1 normal, ctx.power for R). Runs in the background.
 */
export const impact = (layer: Node, at: Pt, p: Palette, k = 1, from?: Pt): void => {
  const back = from ? angleOf(at, from) : undefined;
  const cone = (w: number): [number, number] => (back === undefined ? [0, TAU] : [back - w, back + w]);
  emit(layer, at, { color: [p.core], kind: "glow", life: [0.18, 0.18], size: [60 * k, 170 * k], alpha: 1 });
  emit(layer, at, { color: [p.main], kind: "glow", life: [0.34, 0.34], size: [120 * k, 240 * k], alpha: 0.75 });
  void burst(layer, at, 1, { color: [p.accent], kind: "ring", life: [0.3, 0.3], size: [24, 200 * k], alpha: 0.9 });
  void burst(layer, at, Math.round(18 * k), { color: [p.core, p.accent, p.main], kind: "blade", life: [0.14, 0.34], size: [30 * k, 6], alpha: 1, speed: [260, 640], angle: cone(1.2), drag: 2.4, align: true, stretch: 2.8 });
  void shards(layer, at, p, Math.round(7 * k), [140, 380], cone(1.4));
  void dust(layer, at, p, Math.round(22 * k), 24);
};

/** Charge-up at `at` for `secs` seconds (anticipation, <= 0.25 s on a normal hit): motes pulled in, a swelling haze, a flash. */
export const charge = async (layer: Node, at: Pt, p: Palette, secs: number, size: number): Promise<void> => {
  emit(layer, at, { color: [p.deep], kind: "glow", life: [secs + 0.1, secs + 0.1], size: [size * 0.8, size * 2], alpha: 0.6 });
  await over(layer, secs, () => {
    for (let i = 0; i < 3; i++) {
      const a = rand(0, TAU);
      const r = size * rand(1.2, 1.7);
      emit(layer, polar(at, a, r), { color: [p.accent, p.core, p.main], kind: "dot", life: [0.16, 0.2], size: [7, 2], alpha: 1, speed: [r * 5.5, r * 6], angle: [a + Math.PI, a + Math.PI] });
    }
  });
  emit(layer, at, { color: [p.core], kind: "glow", life: [0.12, 0.12], size: [size * 0.6, size * 1.4], alpha: 1 });
};

/**
 * An energy bolt flying from -> to in `secs` seconds: a layered orb head, a soft tapering tail, motes along the way.
 * `width` = head radius. Resolves exactly on contact (call impact / onBeat right after the await). `arc` bends the path.
 */
export const bolt = async (layer: Node, from: Pt, to: Pt, p: Palette, secs: number, width = 16, arc = 0): Promise<void> => {
  const c = canvas(layer);
  const d = angleOf(from, to);
  const nx = -Math.sin(d);
  const ny = Math.cos(d);
  const len = dist(from, to);
  const at = (u: number): Pt => {
    const q = mix(from, to, u);
    const bend = Math.sin(u * Math.PI) * arc * len;
    return { x: q.x + nx * bend, y: q.y + ny * bend };
  };
  await over(layer, secs, (t) => {
    const u = ease.inOut(t);
    const head = at(u);
    c.g.clear();
    softBeam(c.g, at(Math.max(0, u - 0.28)), head, p, width * 1.6, 0.55);
    orb(c.g, head, p, width * 2.2);
    emit(layer, head, { color: [p.accent, p.main], kind: "dot", life: [0.2, 0.4], size: [5, 1], alpha: 0.9, speed: [10, 60], angle: [0, TAU], drag: 2 });
  });
  c.done();
};

/** A wave spreading on the ground at `at` (flattened by `squash`): a bright rim grows and fades, an inner rim lags. */
export const groundWave = (layer: Node, at: Pt, p: Palette, radius: number, secs = 0.45, squash = 0.45): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    for (const [lag, w, al] of [
      [0, 6, 0.9],
      [0.18, 3, 0.6],
    ] as const) {
      const u = Math.max(0, Math.min(1, (t - lag) / (1 - lag)));
      if (u <= 0) continue;
      const r = radius * (0.2 + 0.8 * (1 - (1 - u) * (1 - u)));
      const fade = 1 - u;
      for (const [ww, cc, aa] of [
        [w * 3, p.main, 0.25],
        [w, p.accent, 0.8],
        [Math.max(1, w * 0.35), p.core, 1],
      ] as const) {
        c.g.lineWidth = ww;
        c.g.strokeColor = col(cc, aa * al * fade);
        c.g.ellipse(at.x, at.y, r, r * squash);
        c.g.stroke();
      }
    }
  }).then(() => c.done());
};

/** A self buff / heal / shield on a slot: a soft pillar of the palette rising, a ground ring, motes going up. */
export const aura = (layer: Node, at: Pt, p: Palette, k = 1): void => {
  groundWave(layer, { x: at.x, y: at.y - 70 }, p, 90 * k, 0.5);
  emit(layer, at, { color: [p.main], kind: "glow", life: [0.45, 0.45], size: [90 * k, 150 * k], alpha: 0.45 });
  void burst(layer, { x: at.x, y: at.y - 40 }, Math.round(16 * k), { color: [p.core, p.accent, p.main], kind: "dot", life: [0.5, 0.9], size: [8, 2], alpha: 1, speed: [60, 160], angle: [UP - 0.2, UP + 0.2], spread: 50, drag: 0.6 });
};
