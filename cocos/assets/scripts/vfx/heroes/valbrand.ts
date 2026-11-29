// VFX of valbrand (docs/VFX.md). Clean anime: blue sword-wind tendrils with a white core, gold for Steadfast and the Verdict.
// No sword is drawn (the card has it): only the trace of its cuts. Icons: art/valbrand/final/*.png.
//  basic_valbrand  one short crescent cut on the target (melee), a few sparks. One hit per hop.
//  valbrand_p      Steadfast (icon p-steadfast): a gold ring closes around his card and a few motes rise: he stands firm (max HP, no hit).
//  valbrand_q      Silencing Strike (icon q: blue flame-like tendrils around a blade): a quick gather, then a big diagonal blue
//                  crescent plus a thin straight cut on the opposite foe, one hit. The Silence mark is drawn by the caller.
//  valbrand_e      Iron Whirl (icon e): a full blue spinning ring around Valbrand, then a cut streak flies to the opposite foe and
//                  (smaller) to each other foe, in engine order; the last hop is the heal on himself (soft aura, no flash).
//  valbrand_r      Vanguard's Verdict (icon r: gold light pillar over a plunged blade, gold tendrils): gold from-the-sky light spear
//                  falls on the target, a wide gold column, ring and the biggest impact of the set; one hit per hop.
import { aura, canvas, charge, impact, orb, softBeam, bolt, groundWave } from "../kit";
import { angleOf, column, flash, meleeSlash, motes, over, ring, settle, slashArc, slashLine, sparks, wait, UP, TAU, polar } from "../helpers";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import type { Hop, Palette, VfxCtx } from "../types";

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** The gold set (Steadfast, Verdict): the palette's accent as body, blue as the outer haze. */
const goldOf = (p: Palette): Palette => ({ core: p.core, main: p.accent, deep: p.main, accent: p.core, dust: [p.accent, p.core] });

registerSkillVfx(basicKey("valbrand"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await meleeSlash(ctx.layer, h.to, angleOf(h.from, h.to), [p.main, p.accent], 1, p.core);
    impact(ctx.layer, h.to, p, 0.6, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.1);
});

registerSkillVfx(skillKey("valbrand", "p"), async (ctx) => {
  const p = goldOf(ctx.palette);
  const at = ctx.from;
  flash(ctx.layer, at, [p.deep], 90, 150, 0.35, 0.4);
  ring(ctx.layer, at, [p.main], 190, 105, 0.35, 0.9);
  ring(ctx.layer, at, [p.core], 160, 100, 0.3, 0.6);
  await wait(ctx.layer, 0.2);
  motes(ctx.layer, at, 10, [p.core, p.main, p.deep], [50, 130], { angle: [UP - 0.5, UP + 0.5], life: [0.3, 0.5], size: [7, 2] });
  await wait(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("valbrand", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    await charge(ctx.layer, h.from, p, 0.15, 44);
    // Blue flame-like tendrils around the cut: a big crescent, a straight cut, and a few trailing blades.
    void slashArc(ctx.layer, polar(h.to, dir + Math.PI, 14), 52, dir + UP + 1.0, -2.0, 16, [p.main, p.deep], 0.12, 0.3, p.core);
    await slashLine(ctx.layer, h.to, dir + 0.7, 110, 9, [p.accent, p.main], 0.1, 0.28, p.core);
    sparks(ctx.layer, h.to, 8, [p.core, p.main], [200, 420], { angle: [dir - 1, dir + 1], size: [18, 4], life: [0.14, 0.3] });
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("valbrand", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  // The whirl around Valbrand: a full ring of blue blades turning once.
  void slashArc(ctx.layer, ctx.from, 58, 0, TAU, 14, [p.main, p.deep], 0.2, 0.28, p.core);
  void slashArc(ctx.layer, ctx.from, 44, Math.PI, TAU, 8, [p.accent], 0.2, 0.22, p.core);
  flash(ctx.layer, ctx.from, [p.main], 60, 150, 0.3, 0.5);
  await wait(ctx.layer, 0.2);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") {
      aura(ctx.layer, h.to, p, 0.8);
      ctx.onBeat?.(i);
      await wait(ctx.layer, 0.15);
      continue;
    }
    const k = i === 0 ? 1 : 0.6;
    await bolt(ctx.layer, h.from, h.to, p, i === 0 ? 0.16 : 0.1, 7 * k);
    impact(ctx.layer, h.to, p, k, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("valbrand", "r"), async (ctx) => {
  const p = goldOf(ctx.palette);
  const hops = hopsOf(ctx);
  // Gold motes gather over Valbrand while the light spear is raised.
  await charge(ctx.layer, ctx.from, p, 0.25, 70 * ctx.power * 0.7);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const top = { x: h.to.x, y: h.to.y + 320 };
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.18, (t) => {
      const head = { x: top.x, y: top.y + (h.to.y - top.y) * t * t };
      c.g.clear();
      softBeam(c.g, top, head, p, 56, 0.7);
      orb(c.g, head, p, 34);
    });
    c.done();
    flash(ctx.layer, h.to, [p.core], 90, 260, 0.2, 1);
    ring(ctx.layer, h.to, [p.main], 40, 300, 0.35, 0.9);
    groundWave(ctx.layer, { x: h.to.x, y: h.to.y - 40 }, p, 150, 0.45);
    impact(ctx.layer, h.to, p, ctx.power, h.from);
    sparks(ctx.layer, h.to, 14, [p.core, p.main], [200, 520], { angle: [UP - 1.2, UP + 1.2], size: [22, 5], life: [0.2, 0.45] });
    void column(ctx.layer, h.to, [p.main, p.core], 260, 54, 0.3);
    ctx.onBeat?.(i);
    if (i < hops.length - 1) await wait(ctx.layer, 0.1);
  }
  await settle(ctx.layer, 0.3);
});
