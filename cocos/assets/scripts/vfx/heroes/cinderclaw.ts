// VFX of Cinderclaw, the Scrap Hermit (docs/VFX.md, docs/heroes/cinderclaw.md). Palette: lava orange on bronze, near-white warm core.
// Icons used (art/crab/final): p = claw gripping a glowing card in an ember swirl, q = one tongue of flame from a bronze pipe,
// e = a basalt spiral shell with lava cracks and flaking plates, r = a basalt cone spewing a lava fountain and falling drops.
//
// basic_cinderclaw   a small ember lobbed from the pipe: short cel flame bolt, one hit per hop (only the fire is drawn, no pipe).
// cinderclaw_p       Scrap Shell: when the passive fires, embers swirl in and a lava-lit card glints at the caster. Light, no hit.
// cinderclaw_q       Flame Pipe: one flame jet per enemy hop, from the caster, widening toward the target (q icon), then a hot impact.
// cinderclaw_e       Magma Shell: basalt plates close around the caster's own card, lava cracks flash, a bronze ring tightens (shield).
// cinderclaw_r       Eruption: the ground cracks under each enemy in hop order and a lava fountain bursts with falling drops (r icon).
// cinderclaw_shell   Nhat Vo: a card is lifted from the graveyard side, wrapped in basalt and lava, and drops into the hand.
import { canvas, col, impact } from "../kit";
import { taper } from "../shape";
import { angleOf, burst, cardShape, drops, ease, emit, flash, mix, motes, over, polar, rand, ring, settle, shift, smoke, sparks, TAU, UP, wait } from "../helpers";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The hops the engine gave, else one hit per target (or the caster itself). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A flame jet a -> b that widens toward the head (the q icon): a dark haze, a lava body, a bright accent and a thin core. */
const jet = async (layer: VfxCtx["layer"], a: Pt, b: Pt, p: Palette, secs: number, width: number): Promise<void> => {
  const c = canvas(layer);
  const d = angleOf(a, b);
  const nx = -Math.sin(d);
  const ny = Math.cos(d);
  const ph = rand(0, TAU);
  await over(layer, secs, (t) => {
    const u = ease.out(t);
    const head = mix(a, b, u);
    const pts: Pt[] = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const q = mix(a, head, k);
      const w = Math.sin(k * 7 + ph + t * 14) * 4 * k;
      pts.push({ x: q.x + nx * w, y: q.y + ny * w });
    }
    c.g.clear();
    taper(c.g, pts, 4, width, col(p.deep, 0.3));
    taper(c.g, pts, 3, width * 0.72, col(p.main, 0.75));
    taper(c.g, pts, 2, width * 0.42, col(p.accent, 0.9));
    taper(c.g, pts, 1.5, width * 0.18, col(p.core, 1));
    emit(layer, head, { color: [p.accent, p.main], kind: "glow", life: [0.2, 0.35], size: [width * 1.1, 6], alpha: 0.8, speed: [20, 90], angle: [UP - 0.8, UP + 0.8], gravity: 120 });
  });
  c.done();
};

/** Embers drawn into a point (anticipation). */
const embersIn = (layer: VfxCtx["layer"], at: Pt, p: Palette, r: number, n: number): void => {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const rr = r * rand(0.8, 1.15);
    const life = rand(0.14, 0.22);
    emit(layer, polar(at, a, rr), { color: [p.accent, p.core, p.main], kind: "dot", life: [life, life], size: [7, 2], alpha: 1, speed: [rr / life, rr / life], angle: [a + Math.PI + 0.5, a + Math.PI + 0.5] });
  }
};

/** Basalt plates (dark cel blades with a lava rim) around `at`, radius r; `lava` brightens the rim cracks. */
const plates = (layer: VfxCtx["layer"], at: Pt, p: Palette, r: number, n: number, life: number, lava: number, turn: number): void => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn;
    const pos = polar(at, a, r);
    emit(layer, pos, { color: [p.deep], kind: "blade", additive: false, life: [life, life], size: [46, 34], alpha: 0.95, rotation: a + UP, stretch: 1.2 });
    emit(layer, pos, { color: [p.main], kind: "blade", life: [life, life], size: [34, 8], alpha: 0.5 + 0.5 * lava, rotation: a + UP, stretch: 1.3 });
  }
};

// ---- basic ----
registerSkillVfx(basicKey("cinderclaw"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    embersIn(ctx.layer, h.from, p, 40, 4);
    await jet(ctx.layer, h.from, h.to, p, 0.2, 18);
    impact(ctx.layer, h.to, p, 0.8, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- passive: Scrap Shell moment ----
registerSkillVfx(skillKey("cinderclaw", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  embersIn(ctx.layer, at, p, 70, 14);
  await wait(ctx.layer, 0.15);
  const c = canvas(ctx.layer);
  const card = shift(at, 0, 10);
  await over(ctx.layer, 0.3, (t) => {
    c.g.clear();
    const s = Math.sin(t * Math.PI);
    cardShape(ctx.layer, shift(card, 0, 24 * t), 0.12 * Math.sin(t * 6), 46, [p.accent, p.main], 0.05, s, [p.core]);
    emit(ctx.layer, polar(at, t * 9, 50), { color: [p.main, p.accent], kind: "dot", life: [0.2, 0.3], size: [8, 2], alpha: 1 });
  });
  c.done();
  flash(ctx.layer, card, [p.core], 30, 90, 0.18, 0.8);
  ring(ctx.layer, at, [p.accent], 40, 150, 0.28, 0.7);
  smoke(ctx.layer, at, 2, [p.deep], 20, 50, { alpha: 0.3 });
});

// ---- Q: Flame Pipe ----
registerSkillVfx(skillKey("cinderclaw", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  embersIn(ctx.layer, ctx.from, p, 60, 10);
  flash(ctx.layer, ctx.from, [p.main], 30, 80, 0.15, 0.7);
  await wait(ctx.layer, 0.14);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await jet(ctx.layer, h.from, h.to, p, 0.2, 34);
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

// ---- E: Magma Shell ----
registerSkillVfx(skillKey("cinderclaw", "e"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  const n = 8;
  await over(ctx.layer, 0.3, (t) => {
    const r = 130 - 70 * ease.out(t);
    plates(ctx.layer, at, p, r, n, 0.07, t, t * 1.2);
  });
  flash(ctx.layer, at, [p.core], 60, 190, 0.2, 0.9);
  ring(ctx.layer, at, [p.accent], 150, 60, 0.3, 0.9);
  sparks(ctx.layer, at, 10, [p.core, p.accent, p.main], [120, 320]);
  for (let k = 0; k < 4; k++) {
    plates(ctx.layer, at, p, 62, n, 0.07, 1, 1.2);
    await wait(ctx.layer, 0.07);
  }
  ctx.onBeat?.(0);
  void burst(ctx.layer, at, 8, { color: [p.accent, p.main], kind: "dot", life: [0.3, 0.6], size: [8, 2], alpha: 1, speed: [30, 110], angle: [UP - 0.5, UP + 0.5], gravity: 90, spread: 50 });
  await settle(ctx.layer, 0.3);
});

// ---- R: Eruption ----
registerSkillVfx(skillKey("cinderclaw", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  embersIn(ctx.layer, ctx.from, p, 110, 26);
  flash(ctx.layer, ctx.from, [p.deep, p.main], 80, 240, 0.3, 0.7);
  await wait(ctx.layer, 0.28);
  for (let i = 0; i < hops.length; i++) {
    const at = hops[i].to;
    // the ground cracks: a flat lava ring and a hot glow under the target
    const foot = shift(at, 0, -40);
    ring(ctx.layer, foot, [p.accent], 20, 140, 0.22, 0.8);
    flash(ctx.layer, foot, [p.main], 30, 110, 0.2, 0.9);
    await wait(ctx.layer, 0.1);
    // the fountain: a bright column rising, then heavy lava drops falling back
    await over(ctx.layer, 0.14, (t) => {
      const h = 150 * ease.out(t);
      for (let j = 0; j < 3; j++) emit(ctx.layer, shift(foot, rand(-14, 14), h * rand(0, 1)), { color: [p.core, p.accent, p.main], kind: "glow", life: [0.18, 0.3], size: [46, 14], alpha: 0.9, speed: [60, 160], angle: [UP - 0.2, UP + 0.2], gravity: -300 });
    });
    impact(ctx.layer, at, p, k, hops[i].from);
    flash(ctx.layer, shift(at, 0, 40), [p.core], 50 * k, 160 * k, 0.2, 0.9);
    drops(ctx.layer, shift(at, 0, 40), 12, [p.main, p.accent, p.deep], { speed: [140, 340], angle: [0.4, Math.PI - 0.4], life: [0.5, 0.7] });
    motes(ctx.layer, at, 8, [p.accent, p.core], [60, 220], { gravity: 140 });
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.06);
  }
  await settle(ctx.layer, 0.3);
});

// ---- extra key: Nhat Vo (the Shell pick) ----
registerSkillVfx(
  "cinderclaw_shell",
  async (ctx) => {
    const p = ctx.palette;
    const start = shift(ctx.from, 150, 40);
    const end = shift(ctx.from, 0, -150);
    const c = canvas(ctx.layer);
    // the card is lifted out of the graveyard side
    await over(ctx.layer, 0.18, (t) => {
      cardShape(ctx.layer, shift(start, 0, 40 * ease.out(t)), 0.2 * (1 - t), 44, [p.accent, p.main], 0.05, t, [p.core]);
    });
    const top = shift(start, 0, 40);
    // basalt wraps it, lava seams flare
    await over(ctx.layer, 0.22, (t) => {
      cardShape(ctx.layer, top, 0, 44, [p.accent, p.main], 0.05, 1 - t * 0.6, [p.core]);
      plates(ctx.layer, top, p, 46 - 26 * t, 6, 0.06, t, t * 2);
    });
    flash(ctx.layer, top, [p.core], 30, 100, 0.16, 0.9);
    ring(ctx.layer, top, [p.accent], 80, 30, 0.2, 0.8);
    // into the hand
    await over(ctx.layer, 0.2, (t) => {
      const q = mix(top, end, ease.inOut(t));
      emit(ctx.layer, q, { color: [p.deep], kind: "glow", life: [0.08, 0.08], size: [50, 40], alpha: 0.8, additive: false });
      emit(ctx.layer, q, { color: [p.accent, p.main], kind: "dot", life: [0.2, 0.3], size: [8, 2], alpha: 1, speed: [10, 60], angle: [0, TAU] });
    });
    c.done();
    flash(ctx.layer, end, [p.main], 40, 110, 0.16, 0.8);
    sparks(ctx.layer, end, 6, [p.core, p.accent], [100, 240]);
    await settle(ctx.layer, 0.2);
  },
  "Nhặt Vỏ",
);

