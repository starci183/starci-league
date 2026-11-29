// VFX of borvik (docs/VFX.md, docs/heroes/borvik.md). Palette: ice blue, white, dark navy. Marks of the shield, no weapon drawn.
//   basic_borvik: art p-frostmark (claws, white fur): a short smash of frost on the opposite foe, one beat.
//   borvik_p:     art p-frostmark (the snowflake heart): Twin Armor gained, a six-point frost star and a rim ring on Borvik, light.
//   borvik_q:     art q-glacier-toss: a faceted ice chunk with a streaming tail flies to the one foe and bursts in shards.
//   borvik_e:     art e-bulwark: Quick, shield only: a frost ring closes on Borvik and ice plates settle round him (the caller
//                 plays the chain ring; the redirected hit itself is borvik_redirect).
//   borvik_r:     art r-avalanche: Borvik slams the ground, a wave of ice spikes erupts under every foe in engine order, one beat each.
//   borvik_redirect: the hit aimed at an ally bends at the ally and flies back to Borvik (reflectBack), one beat.
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { canvas, charge, col, impact, orb, shards, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { aim, angleOf, dist, ease, emit, flash, meleeSmash, mix, motes, over, polar, rand, ring, seg, settle, shift, smoke, spikes, sparks, star, TAU, UP, wait } from "../helpers";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The real hops, or one per target (the caster itself when there is none). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A faceted ice crystal at `at` pointing along `dir`: dark body, main facet, light facet, bright rim (cel, 3 tones). */
const drawCrystal = (g: ReturnType<typeof canvas>["g"], at: Pt, dir: number, len: number, p: Palette, alpha = 1): void => {
  const pt = (f: number, s: number): Pt => {
    const a = polar(at, dir, f * len);
    return polar(a, dir + UP, s * len);
  };
  const outline: [number, number][] = [[1, 0], [0.35, 0.34], [-0.55, 0.3], [-0.9, 0], [-0.55, -0.3], [0.35, -0.34]];
  const poly = (pts: Pt[], c: number, a: number): void => {
    g.fillColor = col(c, a * alpha);
    g.moveTo(pts[0].x, pts[0].y);
    for (const q of pts) g.lineTo(q.x, q.y);
    g.close();
    g.fill();
  };
  poly(outline.map(([f, s]) => pt(f, s)), p.deep, 0.95);
  poly([pt(1, 0), pt(0.35, 0.34), pt(-0.55, 0.3), pt(-0.2, 0)].map((q) => q), p.main, 0.95);
  poly([pt(1, 0), pt(0.35, 0.34), pt(0.1, 0.05)], p.accent, 0.9);
  poly([pt(1, 0), pt(0.1, 0.05), pt(0.2, -0.2), pt(0.35, -0.34)], p.core, 0.8);
  g.lineWidth = 1.5;
  g.strokeColor = col(p.core, alpha);
  g.moveTo(pt(0.35, 0.34).x, pt(0.35, 0.34).y);
  g.lineTo(pt(1, 0).x, pt(1, 0).y);
  g.lineTo(pt(0.35, -0.34).x, pt(0.35, -0.34).y);
  g.stroke();
};

/** Frost plates and a closing ring round a slot (shield): ring shrinks from big to small in the accent colour. */
const frostShield = (layer: VfxCtx["layer"], at: Pt, p: Palette, k: number): void => {
  ring(layer, at, [p.accent], 220 * k, 90 * k, 0.32, 0.9);
  ring(layer, at, [p.main], 170 * k, 70 * k, 0.36, 0.6);
  flash(layer, at, [p.main], 70, 150 * k, 0.4, 0.4);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.3;
    const from = polar(at, a, 110 * k);
    const to = polar(at, a, 64 * k);
    emit(layer, mix(from, to, 0.5), { color: [p.deep, p.main], kind: "blade", additive: false, life: [0.32, 0.4], size: [26, 16], alpha: 0.95, rotation: a, stretch: 1.4, speed: [90, 120], angle: [a + Math.PI, a + Math.PI] });
    emit(layer, mix(from, to, 0.5), { color: [p.core], kind: "blade", life: [0.26, 0.32], size: [16, 4], alpha: 1, rotation: a, stretch: 1.6, speed: [90, 120], angle: [a + Math.PI, a + Math.PI] });
  }
  motes(layer, at, 8, [p.core, p.accent], [20, 70], { life: [0.3, 0.5], size: [6, 1] });
};

registerSkillVfx(basicKey("borvik"), async (ctx) => {
  const to = ctx.to[0] ?? ctx.from;
  const p = ctx.palette;
  await meleeSmash(ctx.layer, to, [p.main, p.core], [p.accent, p.deep]);
  sparks(ctx.layer, to, 5, [p.core, p.accent], [140, 300], { angle: [aim(ctx) - 0.8, aim(ctx) + 0.8], size: [14, 4] });
  ctx.onBeat?.(0);
  await settle(ctx.layer, 0.1);
});

registerSkillVfx(skillKey("borvik", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  ring(ctx.layer, at, [p.accent], 150, 60, 0.3, 0.8);
  star(ctx.layer, shift(at, 0, 10), 44, [p.core, p.accent], 0.4, 0.2);
  star(ctx.layer, shift(at, 0, 10), 30, [p.core, p.main], 0.36, 0.2 + Math.PI / 6);
  motes(ctx.layer, at, 8, [p.core, p.accent, p.main], [30, 90], { angle: [UP - 0.6, UP + 0.6], life: [0.3, 0.5], size: [6, 1] });
  await wait(ctx.layer, 0.4);
}, "Song Giáp");

registerSkillVfx(skillKey("borvik", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await charge(ctx.layer, h.from, p, 0.16, 36);
    const dir = angleOf(h.from, h.to);
    const body = canvas(ctx.layer, false);
    const glow = canvas(ctx.layer);
    await over(ctx.layer, 0.3, (t) => {
      const u = ease.in(t);
      const head = mix(h.from, h.to, u);
      const tail = mix(h.from, h.to, Math.max(0, u - 0.3));
      body.g.clear();
      glow.g.clear();
      softBeam(glow.g, tail, head, p, 22, 0.55);
      orb(glow.g, head, p, 26, 0.6);
      drawCrystal(body.g, head, dir, 22, p);
      emit(ctx.layer, polar(head, dir + Math.PI, 10), { color: [p.core, p.accent], kind: "dot", life: [0.2, 0.35], size: [6, 1], alpha: 1, speed: [10, 60], angle: [0, TAU], drag: 2 });
    });
    body.done();
    glow.done();
    impact(ctx.layer, h.to, p, 1, h.from);
    // frost shards burst out of the chunk as it breaks
    shards(ctx.layer, h.to, p, 8, [120, 340], [dir + Math.PI - 1.4, dir + Math.PI + 1.4], 20);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("borvik", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    frostShield(ctx.layer, hops[i].to, p, 1);
    await wait(ctx.layer, 0.3);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

registerSkillVfx("borvik_redirect", async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    // the hit lands on the ally it was aimed at, then bends back to Borvik
    const at = ctx.to[0] ?? hops[i].to;
    const borvik = ctx.from;
    if (dist(at, borvik) < 20) {
      impact(ctx.layer, borvik, p, 1);
    } else {
      await reflectBack(ctx.layer, at, borvik, p, 1);
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
}, "Chuyển đòn (E)");

registerSkillVfx(skillKey("borvik", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  // anticipation: frost gathers on Borvik, then the shield comes down: a ground wave rolls out toward the foes
  await charge(ctx.layer, ctx.from, p, 0.28, 60);
  meleeSmash(ctx.layer, shift(ctx.from, 0, 20), [p.main, p.core], [p.accent, p.deep]).catch(() => undefined);
  ring(ctx.layer, shift(ctx.from, 0, -24), [p.core], 40, 260, 0.35, 0.8);
  await wait(ctx.layer, 0.08);
  const rnd = (n: number): number => rand(-n, n);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    // a trail of ice races from Borvik to the foe, then spikes erupt under it
    const dir = angleOf(h.from, h.to);
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.14, (t) => {
      c.g.clear();
      const head = mix(h.from, h.to, ease.in(t));
      softBeam(c.g, mix(h.from, h.to, Math.max(0, ease.in(t) - 0.35)), head, p, 18 * k, 0.6);
    });
    c.done();
    const foot = shift(h.to, 0, -30);
    spikes(ctx.layer, foot, 9, 48, 14, [p.deep, p.main], 120 * k * 0.8, 0.55, false);
    spikes(ctx.layer, foot, 6, 34, 10, [p.accent, p.core], 100 * k * 0.8, 0.45, true);
    impact(ctx.layer, h.to, p, k * 0.9, h.from);
    seg(ctx.layer, shift(foot, rnd(8), 0), shift(h.to, rnd(8), 70), 3, [p.core], 0.2, 0.9);
    smoke(ctx.layer, foot, 2, [p.accent, p.main], 30, 60, { alpha: 0.3 });
    ctx.onBeat?.(i);
    void dir;
    await wait(ctx.layer, 0.06);
  }
  await settle(ctx.layer, 0.3);
});
